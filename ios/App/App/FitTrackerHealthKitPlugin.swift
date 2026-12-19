import Foundation
import UIKit
import HealthKit
import Capacitor

class FitTrackerViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(FitTrackerHealthKitPlugin())
    }
}

@objc(FitTrackerHealthKitPlugin)
public class FitTrackerHealthKitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FitTrackerHealthKitPlugin"
    public let jsName = "FitTrackerHealthKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "syncRecent", returnType: CAPPluginReturnPromise)
    ]

    private let healthStore = HKHealthStore()

    private func readTypes() -> Set<HKObjectType> {
        var types = Set<HKObjectType>()
        if let weight = HKObjectType.quantityType(forIdentifier: .bodyMass) { types.insert(weight) }
        if let bodyFat = HKObjectType.quantityType(forIdentifier: .bodyFatPercentage) { types.insert(bodyFat) }
        if let activeEnergy = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) { types.insert(activeEnergy) }
        if let steps = HKObjectType.quantityType(forIdentifier: .stepCount) { types.insert(steps) }
        if let exercise = HKObjectType.quantityType(forIdentifier: .appleExerciseTime) { types.insert(exercise) }
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(sleep) }
        return types
    }

    @objc public func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": HKHealthStore.isHealthDataAvailable()])
    }

    @objc public func requestAuthorization(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.reject("此裝置不支援 Apple Health (HealthKit)。")
            return
        }
        healthStore.requestAuthorization(toShare: nil, read: readTypes()) { success, error in
            if let error = error {
                let msg = error.localizedDescription
                if msg.lowercased().contains("entitlement") {
                    call.reject("尚未啟用 HealthKit 權限：請於 Xcode → Signing & Capabilities 點擊「+ Capability」加入 HealthKit（需付費 Apple Developer 帳號）。")
                } else {
                    call.reject(msg)
                }
                return
            }
            call.resolve(["granted": success])
        }
    }

    @objc public func syncRecent(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.reject("此裝置不支援 Apple Health (HealthKit)。")
            return
        }

        let days = max(1, min(90, call.getInt("days") ?? 14))
        let calendar = Calendar.current
        let now = Date()
        let startOfToday = calendar.startOfDay(for: now)
        guard let startDate = calendar.date(byAdding: .day, value: -(days - 1), to: startOfToday) else {
            call.reject("無法計算同步日期範圍。")
            return
        }

        let dateFormatter = DateFormatter()
        dateFormatter.calendar = calendar
        dateFormatter.locale = Locale(identifier: "en_US_POSIX")
        dateFormatter.dateFormat = "yyyy-MM-dd"

        let isoFormatter = ISO8601DateFormatter()

        // Ensure authorization prompt has been requested before reading
        healthStore.requestAuthorization(toShare: nil, read: readTypes()) { [weak self] success, authError in
            guard let self = self else { return }
            if let authError = authError {
                let msg = authError.localizedDescription
                if msg.lowercased().contains("entitlement") {
                    call.reject("尚未啟用 HealthKit 權限：請於 Xcode → Signing & Capabilities 加入 HealthKit。")
                } else {
                    call.reject(msg)
                }
                return
            }
            if !success {
                call.reject("未獲授權讀取 Apple Health 資料。")
                return
            }

            let lock = NSLock()
            var byDate: [String: [String: Any]] = [:]
            func mergeField(_ dateKey: String, _ field: String, _ value: Any) {
                lock.lock()
                var entry = byDate[dateKey] ?? ["date": dateKey]
                entry[field] = value
                byDate[dateKey] = entry
                lock.unlock()
            }

            let group = DispatchGroup()

            // 1. Latest daily Body Mass (kg)
            if let weightType = HKObjectType.quantityType(forIdentifier: .bodyMass) {
                group.enter()
                let pred = HKQuery.predicateForSamples(withStart: startDate, end: now, options: .strictStartDate)
                let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: true)
                let query = HKSampleQuery(sampleType: weightType, predicate: pred, limit: HKObjectQueryNoLimit, sortDescriptors: [sort]) { _, samples, _ in
                    if let quantitySamples = samples as? [HKQuantitySample] {
                        for sample in quantitySamples {
                            let key = dateFormatter.string(from: sample.endDate)
                            let kg = sample.quantity.doubleValue(for: HKUnit.gramUnit(with: .kilo))
                            if kg >= 20 && kg <= 350 {
                                mergeField(key, "weight", (kg * 100).rounded() / 100)
                            }
                        }
                    }
                    group.leave()
                }
                self.healthStore.execute(query)
            }

            // 2. Latest daily Body Fat Percentage (%)
            if let bfType = HKObjectType.quantityType(forIdentifier: .bodyFatPercentage) {
                group.enter()
                let pred = HKQuery.predicateForSamples(withStart: startDate, end: now, options: .strictStartDate)
                let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: true)
                let query = HKSampleQuery(sampleType: bfType, predicate: pred, limit: HKObjectQueryNoLimit, sortDescriptors: [sort]) { _, samples, _ in
                    if let quantitySamples = samples as? [HKQuantitySample] {
                        for sample in quantitySamples {
                            let key = dateFormatter.string(from: sample.endDate)
                            let raw = sample.quantity.doubleValue(for: HKUnit.percent())
                            let pct = raw <= 1.0 ? raw * 100.0 : raw
                            if pct >= 2 && pct <= 75 {
                                mergeField(key, "bodyFat", (pct * 10).rounded() / 10)
                            }
                        }
                    }
                    group.leave()
                }
                self.healthStore.execute(query)
            }

            // 3. Daily Cumulative Sums (Active kcal, Steps, Exercise minutes)
            let interval = DateComponents(day: 1)
            let sumSpecs: [(HKQuantityTypeIdentifier, HKUnit, String, Bool)] = [
                (.activeEnergyBurned, HKUnit.kilocalorie(), "activeCalories", true),
                (.stepCount, HKUnit.count(), "steps", true),
                (.appleExerciseTime, HKUnit.minute(), "exerciseMinutes", true)
            ]

            for (identifier, unit, fieldName, roundInt) in sumSpecs {
                guard let qType = HKObjectType.quantityType(forIdentifier: identifier) else { continue }
                group.enter()
                let pred = HKQuery.predicateForSamples(withStart: startDate, end: now, options: .strictStartDate)
                let statsQuery = HKStatisticsCollectionQuery(
                    quantityType: qType,
                    quantitySamplePredicate: pred,
                    options: .cumulativeSum,
                    anchorDate: startOfToday,
                    intervalComponents: interval
                )
                statsQuery.initialResultsHandler = { _, results, _ in
                    if let results = results {
                        results.enumerateStatistics(from: startDate, to: now) { stats, _ in
                            if let sum = stats.sumQuantity() {
                                let val = sum.doubleValue(for: unit)
                                if val > 0 {
                                    let key = dateFormatter.string(from: stats.startDate)
                                    mergeField(key, fieldName, roundInt ? Int(val.rounded()) : val)
                                }
                            }
                        }
                    }
                    group.leave()
                }
                self.healthStore.execute(statsQuery)
            }

            // 4. Nightly Sleep Analysis (merged intervals per wake-up day to prevent Apple Watch + iPhone double counting)
            if let sleepType = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) {
                group.enter()
                let sleepStart = calendar.date(byAdding: .hour, value: -18, to: startDate) ?? startDate
                let pred = HKQuery.predicateForSamples(withStart: sleepStart, end: now, options: .strictStartDate)
                let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)
                let query = HKSampleQuery(sampleType: sleepType, predicate: pred, limit: HKObjectQueryNoLimit, sortDescriptors: [sort]) { _, samples, _ in
                    if let catSamples = samples as? [HKCategorySample] {
                        var intervalsByDay: [String: [(Date, Date)]] = [:]
                        for sample in catSamples {
                            if !Self.isAsleepValue(sample.value) { continue }
                            if sample.endDate <= sample.startDate { continue }
                            let wakeKey = dateFormatter.string(from: sample.endDate)
                            intervalsByDay[wakeKey, default: []].append((sample.startDate, sample.endDate))
                        }

                        for (dayKey, rawIntervals) in intervalsByDay {
                            let sorted = rawIntervals.sorted { $0.0 < $1.0 }
                            var merged: [(Date, Date)] = []
                            for seg in sorted {
                                if let last = merged.last, seg.0 <= last.1 {
                                    merged[merged.count - 1].1 = max(last.1, seg.1)
                                } else {
                                    merged.append(seg)
                                }
                            }
                            let totalSeconds = merged.reduce(0.0) { $0 + $1.1.timeIntervalSince($1.0) }
                            let hours = (totalSeconds / 3600.0 * 10).rounded() / 10
                            if hours > 0 && hours <= 24 {
                                mergeField(dayKey, "sleepHours", hours)
                            }
                        }
                    }
                    group.leave()
                }
                self.healthStore.execute(query)
            }

            group.notify(queue: .main) {
                let sortedDays = byDate.keys.sorted().compactMap { byDate[$0] }
                call.resolve([
                    "updatedAt": isoFormatter.string(from: now),
                    "days": sortedDays
                ])
            }
        }
    }

    private static func isAsleepValue(_ value: Int) -> Bool {
        if #available(iOS 16.0, *) {
            return value == HKCategoryValueSleepAnalysis.asleepUnspecified.rawValue
                || value == HKCategoryValueSleepAnalysis.asleepCore.rawValue
                || value == HKCategoryValueSleepAnalysis.asleepDeep.rawValue
                || value == HKCategoryValueSleepAnalysis.asleepREM.rawValue
        } else {
            return value == HKCategoryValueSleepAnalysis.asleep.rawValue
        }
    }
}
