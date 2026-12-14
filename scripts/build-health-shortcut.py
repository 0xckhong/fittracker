#!/usr/bin/env python3
"""
Builds the unsigned Apple Shortcut (.wflow) for FitTracker Apple Health Background Cloud Sync (Scheme B),
ready to be signed via `/usr/bin/shortcuts sign --mode anyone`.

Reads ALL core Apple Health metrics on iPhone:
  1. Weight (kg) — latest sample in last 14 days + sample Start Date
  2. Body Fat Percentage (%) — latest sample in last 14 days + sample Start Date
  3. Sleep (duration) — today's asleep intervals (excluding In Bed / Awake)
  4. Active Energy (kcal) — today's active calories grouped by Day (deduplicated across Watch + iPhone)
  5. Steps (count) — today's step count grouped by Day (deduplicated across Watch + iPhone)
  6. Exercise Minutes (min) — today's Apple Exercise Time grouped by Day

Packages into unbreakable quoted JSON, Base64-encodes (single line), and silently PUTs
`apple-health.json` into the user's private `0xckhong/fittracker-backup` GitHub repository.
"""

import plistlib
import sys
import uuid

OBJ = "\ufffc"


def new_uuid() -> str:
    return str(uuid.uuid4()).upper()


def action_output_ref(uuid_str: str, output_name: str, aggrandizements=None) -> dict:
    val = {
        "OutputName": output_name,
        "OutputUUID": uuid_str,
        "Type": "ActionOutput",
    }
    if aggrandizements:
        val["Aggrandizements"] = aggrandizements
    return val


def attachment_param(ref_val: dict) -> dict:
    return {
        "Value": ref_val,
        "WFSerializationType": "WFTextTokenAttachment",
    }


def token_string(parts) -> dict:
    """
    `parts` is a list of strings and/or `action_output_ref(...)` dicts.
    Computes exact UTF-16 code unit offsets for `attachmentsByRange`.
    """
    out_chars = []
    attachments = {}
    utf16_pos = 0
    for part in parts:
        if isinstance(part, str):
            for ch in part:
                out_chars.append(ch)
                utf16_pos += 2 if ord(ch) >= 0x10000 else 1
        elif isinstance(part, dict):
            attachments[f"{{{utf16_pos}, 1}}"] = part
            out_chars.append(OBJ)
            utf16_pos += 1
        else:
            raise TypeError(f"Unsupported token part: {part!r}")
    return {
        "Value": {
            "attachmentsByRange": attachments,
            "string": "".join(out_chars),
        },
        "WFSerializationType": "WFTextTokenString",
    }


def dict_field_headers(header_pairs) -> dict:
    """
    `header_pairs` is a list of (key_str, value_str_or_parts_list).
    """
    items = []
    for k, v in header_pairs:
        wf_key = token_string([k])
        wf_val = token_string(v if isinstance(v, list) else [v])
        items.append(
            {
                "WFItemType": 0,
                "WFKey": wf_key,
                "WFValue": wf_val,
            }
        )
    return {
        "Value": {
            "WFDictionaryFieldValueItems": items,
        },
        "WFSerializationType": "WFDictionaryFieldValue",
    }


def health_filter_action(
    sample_type: str,
    uuid_str: str,
    output_name: str,
    *,
    unit: str = "",
    is_today: bool = True,
    last_days: int = 14,
    group_by_day: bool = False,
    limit_one_latest: bool = False,
    extra_templates=None,
) -> dict:
    templates = [
        {
            "Operator": 4,
            "Property": "Type",
            "Removable": False,
            "Unit": 4,
            "VariableOverrides": {},
            "Values": {
                "Enumeration": {
                    "Value": sample_type,
                    "WFSerializationType": "WFStringSubstitutableState",
                }
            },
        }
    ]
    if is_today:
        templates.append(
            {
                "Operator": 1002,  # Is Today
                "Property": "Start Date",
                "Removable": True,
                "Unit": 16,
                "VariableOverrides": {},
                "Values": {},
            }
        )
    else:
        templates.append(
            {
                "Operator": 1000,  # Is in the Last N Days
                "Property": "Start Date",
                "Removable": True,
                "Unit": 16,
                "VariableOverrides": {},
                "Values": {
                    "Number": last_days,
                    "Unit": 16,
                },
            }
        )
    if extra_templates:
        templates.extend(extra_templates)

    params = {
        "CustomOutputName": output_name,
        "UUID": uuid_str,
        "WFContentItemFilter": {
            "Value": {
                "WFActionParameterFilterPrefix": 1,
                "WFActionParameterFilterTemplates": templates,
                "WFContentPredicateBoundedDate": False,
            },
            "WFSerializationType": "WFContentPredicateTableTemplate",
        },
    }
    if unit:
        params["WFHKSampleFilteringUnit"] = unit
    if group_by_day:
        params["WFHKSampleFilteringGroupBy"] = "Day"
        params["WFHKSampleFilteringFillMissing"] = False
    if limit_one_latest:
        params["WFContentItemSortProperty"] = "Start Date"
        params["WFContentItemSortOrder"] = "Latest First"
        params["WFContentItemLimitEnabled"] = True
        params["WFContentItemLimitNumber"] = 1.0

    return {
        "WFWorkflowActionIdentifier": "is.workflow.actions.filter.health.quantity",
        "WFWorkflowActionParameters": params,
    }


def build_workflow() -> dict:
    repo_uuid = new_uuid()
    token_uuid = new_uuid()
    today_uuid = new_uuid()
    iso_uuid = new_uuid()

    w_uuid = new_uuid()
    w_date_uuid = new_uuid()
    bf_uuid = new_uuid()
    bf_date_uuid = new_uuid()
    sleep_uuid = new_uuid()
    sleep_sum_uuid = new_uuid()
    kcal_sample_uuid = new_uuid()
    kcal_sum_uuid = new_uuid()
    steps_sample_uuid = new_uuid()
    steps_sum_uuid = new_uuid()
    ex_sample_uuid = new_uuid()
    ex_sum_uuid = new_uuid()

    json_uuid = new_uuid()
    b64_uuid = new_uuid()
    url_uuid = new_uuid()
    get_res_uuid = new_uuid()
    sha_uuid = new_uuid()
    cond_group_uuid = new_uuid()
    put_body_sha_uuid = new_uuid()
    put_res_sha_uuid = new_uuid()
    put_body_new_uuid = new_uuid()
    put_res_new_uuid = new_uuid()

    current_date_attachment = attachment_param({"Type": "CurrentDate"})

    actions = [
        # 0: Header Comment
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
            "WFWorkflowActionParameters": {
                "WFCommentActionText": (
                    "FitTracker Apple Health 背景雲端同步（方案 B）\n"
                    "自動讀取：體重、體脂率、睡眠、活動能量、步數、運動時間，並靜默上傳至私人 GitHub 倉庫 apple-health.json。\n"
                    "提示：如中文 iOS 首次打開見下方「尋找健康樣本」類型空白，請點一下揀返對應項目即可。"
                )
            },
        },
        # 1: Private Repo (Import Question 0)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "GitHubRepo",
                "UUID": repo_uuid,
                "WFTextActionText": "0xckhong/fittracker-backup",
            },
        },
        # 2: GitHub Fine-grained Token (Import Question 1)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "GitHubToken",
                "UUID": token_uuid,
                "WFTextActionText": "",
            },
        },
        # 3: Format Today yyyy-MM-dd
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.format.date",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "TodayDate",
                "UUID": today_uuid,
                "WFDate": current_date_attachment,
                "WFDateFormat": "yyyy-MM-dd",
                "WFDateFormatStyle": "Custom",
            },
        },
        # 4: Format Current ISO 8601 Timestamp
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.format.date",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "NowISO",
                "UUID": iso_uuid,
                "WFDate": current_date_attachment,
                "WFDateFormatStyle": "ISO 8601",
                "WFISO8601IncludeTime": True,
            },
        },
        # 5-7: [1/6] Weight (kg) + Weight Sample Date
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
            "WFWorkflowActionParameters": {
                "WFCommentActionText": "[1/6 體重] 讀取最近 14 日最新一筆體重 (kg)",
            },
        },
        health_filter_action(
            "Weight",
            w_uuid,
            "LatestWeight",
            unit="kg",
            is_today=False,
            last_days=14,
            limit_one_latest=True,
        ),
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.format.date",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "WeightDate",
                "UUID": w_date_uuid,
                "WFDate": attachment_param(
                    action_output_ref(
                        w_uuid,
                        "LatestWeight",
                        [
                            {
                                "PropertyName": "Start Date",
                                "PropertyUserInfo": 0,
                                "Type": "WFPropertyVariableAggrandizement",
                            }
                        ],
                    )
                ),
                "WFDateFormat": "yyyy-MM-dd",
                "WFDateFormatStyle": "Custom",
            },
        },
        # 8-10: [2/6] Body Fat Percentage (%) + Sample Date
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
            "WFWorkflowActionParameters": {
                "WFCommentActionText": "[2/6 體脂率] 讀取最近 14 日最新一筆體脂率 (%)",
            },
        },
        health_filter_action(
            "Body Fat Percentage",
            bf_uuid,
            "LatestBodyFat",
            unit="%",
            is_today=False,
            last_days=14,
            limit_one_latest=True,
        ),
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.format.date",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "BodyFatDate",
                "UUID": bf_date_uuid,
                "WFDate": attachment_param(
                    action_output_ref(
                        bf_uuid,
                        "LatestBodyFat",
                        [
                            {
                                "PropertyName": "Start Date",
                                "PropertyUserInfo": 0,
                                "Type": "WFPropertyVariableAggrandizement",
                            }
                        ],
                    )
                ),
                "WFDateFormat": "yyyy-MM-dd",
                "WFDateFormatStyle": "Custom",
            },
        },
        # 11-13: [3/6] Sleep Duration (excluding In Bed & Awake)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
            "WFWorkflowActionParameters": {
                "WFCommentActionText": "[3/6 睡眠] 讀取今日睡眠總時數（排除臥床 In Bed 及清醒 Awake）",
            },
        },
        health_filter_action(
            "Sleep",
            sleep_uuid,
            "SleepSamples",
            is_today=True,
            extra_templates=[
                {
                    "Operator": 5,  # Is Not
                    "Property": "Value",
                    "Removable": True,
                    "Unit": 4,
                    "VariableOverrides": {},
                    "Values": {
                        "Enumeration": {
                            "Value": "In Bed",
                            "WFSerializationType": "WFStringSubstitutableState",
                        }
                    },
                },
                {
                    "Operator": 5,  # Is Not
                    "Property": "Value",
                    "Removable": True,
                    "Unit": 4,
                    "VariableOverrides": {},
                    "Values": {
                        "Enumeration": {
                            "Value": "Awake",
                            "WFSerializationType": "WFStringSubstitutableState",
                        }
                    },
                },
            ],
        ),
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.statistics",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "TodaySleepDuration",
                "UUID": sleep_sum_uuid,
                "WFInput": attachment_param(
                    action_output_ref(
                        sleep_uuid,
                        "SleepSamples",
                        [
                            {
                                "PropertyName": "Duration",
                                "PropertyUserInfo": 0,
                                "Type": "WFPropertyVariableAggrandizement",
                            }
                        ],
                    )
                ),
                "WFStatisticsOperation": "Sum",
            },
        },
        # 14-16: [4/6] Active Energy (kcal, Group by Day)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
            "WFWorkflowActionParameters": {
                "WFCommentActionText": "[4/6 活動消耗] 今日活動能量 (kcal，按日合併去重)",
            },
        },
        health_filter_action(
            "Active Energy",
            kcal_sample_uuid,
            "ActiveEnergySamples",
            unit="kcal",
            is_today=True,
            group_by_day=True,
        ),
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.statistics",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "TodayActiveKcal",
                "UUID": kcal_sum_uuid,
                "WFInput": attachment_param(
                    action_output_ref(kcal_sample_uuid, "ActiveEnergySamples")
                ),
                "WFStatisticsOperation": "Sum",
            },
        },
        # 17-19: [5/6] Steps (count, Group by Day)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
            "WFWorkflowActionParameters": {
                "WFCommentActionText": "[5/6 步數] 今日總步數 (按日自動合併 iPhone + Apple Watch)",
            },
        },
        health_filter_action(
            "Steps",
            steps_sample_uuid,
            "StepSamples",
            unit="count",
            is_today=True,
            group_by_day=True,
        ),
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.statistics",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "TodaySteps",
                "UUID": steps_sum_uuid,
                "WFInput": attachment_param(
                    action_output_ref(steps_sample_uuid, "StepSamples")
                ),
                "WFStatisticsOperation": "Sum",
            },
        },
        # 20-22: [6/6] Apple Exercise Minutes (min, Group by Day)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
            "WFWorkflowActionParameters": {
                "WFCommentActionText": "[6/6 運動時間] 今日 Apple Watch 運動分鐘 (min)",
            },
        },
        health_filter_action(
            "Exercise Minutes",
            ex_sample_uuid,
            "ExerciseSamples",
            unit="min",
            is_today=True,
            group_by_day=True,
        ),
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.statistics",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "TodayExerciseMin",
                "UUID": ex_sum_uuid,
                "WFInput": attachment_param(
                    action_output_ref(ex_sample_uuid, "ExerciseSamples")
                ),
                "WFStatisticsOperation": "Sum",
            },
        },
        # 23: Construct Quoted JSON Payload
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "HealthJSON",
                "UUID": json_uuid,
                "WFTextActionText": token_string(
                    [
                        '{\n  "schema": "fittracker-apple-health-v1",\n  "updatedAt": "',
                        action_output_ref(iso_uuid, "NowISO"),
                        '",\n  "date": "',
                        action_output_ref(today_uuid, "TodayDate"),
                        '",\n  "weight": "',
                        action_output_ref(
                            w_uuid,
                            "LatestWeight",
                            [
                                {
                                    "PropertyName": "Value",
                                    "Type": "WFPropertyVariableAggrandizement",
                                }
                            ],
                        ),
                        '",\n  "weightDate": "',
                        action_output_ref(w_date_uuid, "WeightDate"),
                        '",\n  "bodyFat": "',
                        action_output_ref(
                            bf_uuid,
                            "LatestBodyFat",
                            [
                                {
                                    "PropertyName": "Value",
                                    "Type": "WFPropertyVariableAggrandizement",
                                }
                            ],
                        ),
                        '",\n  "bodyFatDate": "',
                        action_output_ref(bf_date_uuid, "BodyFatDate"),
                        '",\n  "sleepHours": "',
                        action_output_ref(sleep_sum_uuid, "TodaySleepDuration"),
                        '",\n  "activeCalories": "',
                        action_output_ref(kcal_sum_uuid, "TodayActiveKcal"),
                        '",\n  "steps": "',
                        action_output_ref(steps_sum_uuid, "TodaySteps"),
                        '",\n  "exerciseMinutes": "',
                        action_output_ref(ex_sum_uuid, "TodayExerciseMin"),
                        '"\n}',
                    ]
                ),
            },
        },
        # 24: Base64 Encode (No line breaks)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.base64encode",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "EncodedJSON",
                "UUID": b64_uuid,
                "WFBase64LineBreakMode": "None",
                "WFEncodeMode": "Encode",
                "WFInput": attachment_param(action_output_ref(json_uuid, "HealthJSON")),
            },
        },
        # 25: GitHub Contents API URL
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "GitHubApiURL",
                "UUID": url_uuid,
                "WFTextActionText": token_string(
                    [
                        "https://api.github.com/repos/",
                        action_output_ref(repo_uuid, "GitHubRepo"),
                        "/contents/apple-health.json",
                    ]
                ),
            },
        },
        # 26: GET existing apple-health.json to retrieve current SHA
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.downloadurl",
            "WFWorkflowActionParameters": {
                "Advanced": True,
                "CustomOutputName": "ExistingRepoFile",
                "ShowHeaders": True,
                "UUID": get_res_uuid,
                "WFHTTPHeaders": dict_field_headers(
                    [
                        (
                            "Authorization",
                            ["Bearer ", action_output_ref(token_uuid, "GitHubToken")],
                        ),
                        ("Accept", "application/vnd.github+json"),
                        ("X-GitHub-Api-Version", "2022-11-28"),
                    ]
                ),
                "WFHTTPMethod": "GET",
                "WFURL": token_string([action_output_ref(url_uuid, "GitHubApiURL")]),
            },
        },
        # 27: Extract `sha` from GET response
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.getvalueforkey",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "ExistingSha",
                "UUID": sha_uuid,
                "WFDictionaryKey": "sha",
                "WFGetDictionaryValueType": "Value",
                "WFInput": attachment_param(
                    action_output_ref(get_res_uuid, "ExistingRepoFile")
                ),
            },
        },
        # 28: If ExistingSha Has Any Value (WFCondition = 100)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "GroupingIdentifier": cond_group_uuid,
                "WFCondition": 100,
                "WFControlFlowMode": 0,
                "WFInput": {
                    "Type": "Variable",
                    "Variable": attachment_param(
                        action_output_ref(sha_uuid, "ExistingSha")
                    ),
                },
            },
        },
        # 29: PUT Body with SHA
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "PutBodyWithSha",
                "UUID": put_body_sha_uuid,
                "WFTextActionText": token_string(
                    [
                        '{"message":"Sync Apple Health (',
                        action_output_ref(today_uuid, "TodayDate"),
                        ')","content":"',
                        action_output_ref(b64_uuid, "EncodedJSON"),
                        '","sha":"',
                        action_output_ref(sha_uuid, "ExistingSha"),
                        '"}',
                    ]
                ),
            },
        },
        # 30: PUT Request with SHA
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.downloadurl",
            "WFWorkflowActionParameters": {
                "Advanced": True,
                "CustomOutputName": "PutResponse",
                "ShowHeaders": True,
                "UUID": put_res_sha_uuid,
                "WFHTTPBodyType": "File",
                "WFHTTPHeaders": dict_field_headers(
                    [
                        (
                            "Authorization",
                            ["Bearer ", action_output_ref(token_uuid, "GitHubToken")],
                        ),
                        ("Accept", "application/vnd.github+json"),
                        ("Content-Type", "application/json"),
                        ("X-GitHub-Api-Version", "2022-11-28"),
                    ]
                ),
                "WFHTTPMethod": "PUT",
                "WFRequestVariable": attachment_param(
                    action_output_ref(put_body_sha_uuid, "PutBodyWithSha")
                ),
                "WFURL": token_string([action_output_ref(url_uuid, "GitHubApiURL")]),
            },
        },
        # 31: Otherwise (Create new file if 404)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "GroupingIdentifier": cond_group_uuid,
                "WFControlFlowMode": 1,
            },
        },
        # 32: PUT Body without SHA
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "PutBodyNew",
                "UUID": put_body_new_uuid,
                "WFTextActionText": token_string(
                    [
                        '{"message":"Init Apple Health (',
                        action_output_ref(today_uuid, "TodayDate"),
                        ')","content":"',
                        action_output_ref(b64_uuid, "EncodedJSON"),
                        '"}',
                    ]
                ),
            },
        },
        # 33: PUT Request without SHA
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.downloadurl",
            "WFWorkflowActionParameters": {
                "Advanced": True,
                "CustomOutputName": "InitResponse",
                "ShowHeaders": True,
                "UUID": put_res_new_uuid,
                "WFHTTPBodyType": "File",
                "WFHTTPHeaders": dict_field_headers(
                    [
                        (
                            "Authorization",
                            ["Bearer ", action_output_ref(token_uuid, "GitHubToken")],
                        ),
                        ("Accept", "application/vnd.github+json"),
                        ("Content-Type", "application/json"),
                        ("X-GitHub-Api-Version", "2022-11-28"),
                    ]
                ),
                "WFHTTPMethod": "PUT",
                "WFRequestVariable": attachment_param(
                    action_output_ref(put_body_new_uuid, "PutBodyNew")
                ),
                "WFURL": token_string([action_output_ref(url_uuid, "GitHubApiURL")]),
            },
        },
        # 34: End If
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "GroupingIdentifier": cond_group_uuid,
                "UUID": new_uuid(),
                "WFControlFlowMode": 2,
            },
        },
    ]

    return {
        "WFQuickActionSurfaces": [],
        "WFWorkflowActions": actions,
        "WFWorkflowClientVersion": "2302.0.4",
        "WFWorkflowHasOutputFallback": False,
        "WFWorkflowHasShortcutInputVariables": False,
        "WFWorkflowIcon": {
            "WFWorkflowIconGlyphNumber": 59722,
            "WFWorkflowIconStartColor": 255,  # Dark Ink (#171717) matching Scheme C!
        },
        "WFWorkflowImportQuestions": [
            {
                "ActionIndex": 1,
                "Category": "Parameter",
                "DefaultValue": "0xckhong/fittracker-backup",
                "ParameterKey": "WFTextActionText",
                "Text": "1. 私人備份倉庫 (預設 0xckhong/fittracker-backup，毋須修改)：",
            },
            {
                "ActionIndex": 2,
                "Category": "Parameter",
                "DefaultValue": "",
                "ParameterKey": "WFTextActionText",
                "Text": "2. 貼入 GitHub Fine-grained Token (與 FitTracker 雲端同步同一條 github_pat_... 或 ghp_...)：",
            },
        ],
        "WFWorkflowInputContentItemClasses": ["WFStringContentItem"],
        "WFWorkflowMinimumClientVersion": 900,
        "WFWorkflowMinimumClientVersionString": "900",
        "WFWorkflowOutputContentItemClasses": [],
        "WFWorkflowTypes": ["NCWidget", "Watch", "WFWorkflowTypeShowInSearch"],
    }


def main():
    out_path = sys.argv[1] if len(sys.argv) > 1 else "/tmp/fittracker_health_unsigned.wflow"
    wf = build_workflow()
    with open(out_path, "wb") as f:
        plistlib.dump(wf, f, fmt=plistlib.FMT_BINARY)
    print(f"Generated unsigned workflow ({len(wf['WFWorkflowActions'])} actions) -> {out_path}")


if __name__ == "__main__":
    main()
