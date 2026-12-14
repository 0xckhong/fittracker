#!/usr/bin/env python3
"""
Builds localized unsigned Apple Shortcuts (.wflow) for FitTracker Apple Health Cloud Sync (v2),
ready to be signed via `/usr/bin/shortcuts sign --mode anyone`.

Key v2 improvements over v1:
  1. Native localized HealthKit sample names for `zh-hk` (香港繁體中文), `zh-tw` (台灣繁體中文),
     and `en` (English) so iOS Shortcuts never leaves "Find Health Samples" blank!
  2. Multi-day backfill on every single run (no mandatory daily Automation needed!):
     - Weight (kg) & Body Fat (%): last 30 days
     - Overnight Sleep (excluding In Bed & Awake), Active Energy (kcal), Steps, Exercise Minutes: last 7 days
  3. Zero `Calculate Statistics (Sum)` on Sleep Duration (eliminates duration-string type error),
     zero `Format Date` on empty variables (`Repeat with Each` skips empty metrics cleanly), and
     Base64-wrapped `recordsB64` payload (impossible to produce broken JSON from newlines/locales).
  4. Clear self-diagnosing error popup (`Show Result`) if GitHub Token is missing or rejected,
     while staying 100% silent on success so background Automation runs without waking the screen.
"""

import argparse
import os
import plistlib
import uuid

OBJ = "\ufffc"

LOCALES = {
    "zh-hk": {
        "label": "繁體中文（香港）",
        "weight": "體重",
        "body_fat": "體脂肪率",
        "sleep": "睡眠",
        "in_bed": "臥牀時間",
        "awake": "清醒時間",
        "active_energy": "動態能量",
        "steps": "步數",
        "exercise": "運動分鐘",
        "header_comment": (
            "FitTracker Apple Health 雲端同步 v2（香港繁體中文 iPhone 專用）\n"
            "每次執行自動補齊：最近 30 日體重/體脂 + 最近 7 日睡眠、動態能量、步數、運動分鐘，"
            "並上傳至私人 GitHub 倉庫 apple-health.json。"
        ),
        "q1": "1. 私人備份倉庫（預設 0xckhong/fittracker-backup，一般毋須修改）：",
        "q2": "2. 貼上 GitHub Token（與 FitTracker 雲端同步同一條 github_pat_... 或 ghp_...）：",
        "missing_token_msg": (
            "⚠️ 尚未貼入 GitHub Token！\n\n"
            "請喺「捷徑」App 點呢條捷徑右上角「⋯」打開編輯，喺最頂第 2 格「文字」貼入你嘅 GitHub Token"
            "（github_pat_... 或 ghp_...），然後再點一次執行。"
        ),
        "api_err_prefix": "❌ FitTracker 上傳至 GitHub 失敗：\n",
        "api_err_suffix": (
            "\n\n請點捷徑右上角「⋯」檢查：\n"
            "1. 第 1 格倉庫名係咪 owner/repo（例如 0xckhong/fittracker-backup）\n"
            "2. 第 2 格 GitHub Token 係咪有效，並已開啟 Contents: Read and write 權限。"
        ),
    },
    "zh-tw": {
        "label": "繁體中文（台灣）",
        "weight": "體重",
        "body_fat": "體脂肪率",
        "sleep": "睡眠",
        "in_bed": "床上時間",
        "awake": "清醒",
        "active_energy": "動態能量",
        "steps": "步行",
        "exercise": "運動分鐘數",
        "header_comment": (
            "FitTracker Apple Health 雲端同步 v2（台灣繁體中文 iPhone 專用）\n"
            "每次執行自動補齊：最近 30 日體重/體脂 + 最近 7 日睡眠、動態能量、步行、運動分鐘數，"
            "並上傳至私人 GitHub 倉庫 apple-health.json。"
        ),
        "q1": "1. 私人備份倉庫（預設 0xckhong/fittracker-backup，一般毋須修改）：",
        "q2": "2. 貼上 GitHub Token（與 FitTracker 雲端同步同一條 github_pat_... 或 ghp_...）：",
        "missing_token_msg": (
            "⚠️ 尚未貼入 GitHub Token！\n\n"
            "請在「捷徑」App 點此捷徑右上角「⋯」編輯，在最上方第 2 格「文字」貼入你的 GitHub Token"
            "（github_pat_... 或 ghp_...），再點一次執行。"
        ),
        "api_err_prefix": "❌ FitTracker 上傳至 GitHub 失敗：\n",
        "api_err_suffix": (
            "\n\n請點捷徑右上角「⋯」檢查第 1 格倉庫名稱與第 2 格 GitHub Token（需開啟 Contents: Read and write 權限）。"
        ),
    },
    "en": {
        "label": "English",
        "weight": "Weight",
        "body_fat": "Body Fat Percentage",
        "sleep": "Sleep",
        "in_bed": "In Bed",
        "awake": "Awake",
        "active_energy": "Active Energy",
        "steps": "Steps",
        "exercise": "Exercise Minutes",
        "header_comment": (
            "FitTracker Apple Health Cloud Sync v2 (For English iPhone)\n"
            "Automatically syncs last 30 days of Weight & Body Fat + last 7 days of Sleep, Active Energy, "
            "Steps, and Exercise Minutes to apple-health.json in your private GitHub repo."
        ),
        "q1": "1. Private backup repo (default: 0xckhong/fittracker-backup):",
        "q2": "2. Paste your GitHub Token (same github_pat_... or ghp_... used in FitTracker):",
        "missing_token_msg": (
            "⚠️ GitHub Token is empty!\n\n"
            "Tap '⋯' on this shortcut in the Shortcuts app, paste your GitHub Token (github_pat_... or ghp_...) "
            "into Text box #2 at the top, then run it again."
        ),
        "api_err_prefix": "❌ FitTracker GitHub upload failed:\n",
        "api_err_suffix": (
            "\n\nPlease tap '⋯' on this shortcut and check:\n"
            "1. Box #1 repo format is owner/repo (e.g. 0xckhong/fittracker-backup)\n"
            "2. Box #2 GitHub Token is valid with Contents: Read and write permission."
        ),
    },
}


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


def repeat_item_ref(aggrandizements=None) -> dict:
    val = {
        "Type": "Variable",
        "VariableName": "Repeat Item",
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
    last_days: int = 7,
    group_by_day: bool = False,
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
        },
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
        },
    ]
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

    return {
        "WFWorkflowActionIdentifier": "is.workflow.actions.filter.health.quantity",
        "WFWorkflowActionParameters": params,
    }


def append_quantity_loop(
    actions: list,
    *,
    comment_text: str,
    sample_type: str,
    tag: str,
    unit: str,
    last_days: int,
    group_by_day: bool,
    out_name: str,
) -> str:
    samples_uuid = new_uuid()
    grp_uuid = new_uuid()
    date_uuid = new_uuid()
    line_uuid = new_uuid()
    loop_out_uuid = new_uuid()

    actions.extend(
        [
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
                "WFWorkflowActionParameters": {"WFCommentActionText": comment_text},
            },
            health_filter_action(
                sample_type,
                samples_uuid,
                f"{out_name}Samples",
                unit=unit,
                last_days=last_days,
                group_by_day=group_by_day,
            ),
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.repeat.each",
                "WFWorkflowActionParameters": {
                    "GroupingIdentifier": grp_uuid,
                    "WFControlFlowMode": 0,
                    "WFInput": attachment_param(
                        action_output_ref(samples_uuid, f"{out_name}Samples")
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.format.date",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": f"{out_name}ISO",
                    "UUID": date_uuid,
                    "WFDate": attachment_param(
                        repeat_item_ref(
                            [
                                {
                                    "PropertyName": "Start Date",
                                    "PropertyUserInfo": 0,
                                    "Type": "WFPropertyVariableAggrandizement",
                                }
                            ]
                        )
                    ),
                    "WFDateFormatStyle": "ISO 8601",
                    "WFISO8601IncludeTime": True,
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
                "WFWorkflowActionParameters": {
                    "UUID": line_uuid,
                    "WFTextActionText": token_string(
                        [
                            f"{tag}|",
                            action_output_ref(date_uuid, f"{out_name}ISO"),
                            "|",
                            repeat_item_ref(
                                [
                                    {
                                        "PropertyName": "Value",
                                        "Type": "WFPropertyVariableAggrandizement",
                                    }
                                ]
                            ),
                        ]
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.repeat.each",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": out_name,
                    "GroupingIdentifier": grp_uuid,
                    "UUID": loop_out_uuid,
                    "WFControlFlowMode": 2,
                },
            },
        ]
    )
    return loop_out_uuid


def append_response_verification(
    actions: list,
    response_uuid: str,
    response_name: str,
    loc: dict,
) -> None:
    content_uuid = new_uuid()
    err_msg_uuid = new_uuid()
    check_group_uuid = new_uuid()

    actions.extend(
        [
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.getvalueforkey",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "UploadedContent",
                    "UUID": content_uuid,
                    "WFDictionaryKey": "content",
                    "WFGetDictionaryValueType": "Value",
                    "WFInput": attachment_param(
                        action_output_ref(response_uuid, response_name)
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
                "WFWorkflowActionParameters": {
                    "GroupingIdentifier": check_group_uuid,
                    "WFCondition": 100,  # Has Any Value -> Success (silent for background Automation)
                    "WFControlFlowMode": 0,
                    "WFInput": {
                        "Type": "Variable",
                        "Variable": attachment_param(
                            action_output_ref(content_uuid, "UploadedContent")
                        ),
                    },
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
                "WFWorkflowActionParameters": {
                    "GroupingIdentifier": check_group_uuid,
                    "WFControlFlowMode": 1,  # Otherwise -> GitHub API returned an error
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.getvalueforkey",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "GitHubErrorMsg",
                    "UUID": err_msg_uuid,
                    "WFDictionaryKey": "message",
                    "WFGetDictionaryValueType": "Value",
                    "WFInput": attachment_param(
                        action_output_ref(response_uuid, response_name)
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.showresult",
                "WFWorkflowActionParameters": {
                    "Text": token_string(
                        [
                            loc["api_err_prefix"],
                            action_output_ref(err_msg_uuid, "GitHubErrorMsg"),
                            loc["api_err_suffix"],
                        ]
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
                "WFWorkflowActionParameters": {
                    "GroupingIdentifier": check_group_uuid,
                    "UUID": new_uuid(),
                    "WFControlFlowMode": 2,
                },
            },
        ]
    )


def build_workflow(locale_key: str) -> dict:
    loc = LOCALES[locale_key]

    repo_uuid = new_uuid()
    token_uuid = new_uuid()
    token_guard_group = new_uuid()

    today_uuid = new_uuid()
    iso_uuid = new_uuid()

    sleep_samples_uuid = new_uuid()
    sleep_grp_uuid = new_uuid()
    sleep_start_uuid = new_uuid()
    sleep_end_uuid = new_uuid()
    sleep_line_uuid = new_uuid()
    sleep_lines_uuid = new_uuid()

    raw_records_uuid = new_uuid()
    records_b64_uuid = new_uuid()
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
                "WFCommentActionText": loc["header_comment"],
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
        # 2: GitHub Token (Import Question 1)
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
            "WFWorkflowActionParameters": {
                "CustomOutputName": "GitHubToken",
                "UUID": token_uuid,
                "WFTextActionText": "",
            },
        },
        # 3: Guard that GitHubToken Has Any Value
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "GroupingIdentifier": token_guard_group,
                "WFCondition": 100,
                "WFControlFlowMode": 0,
                "WFInput": {
                    "Type": "Variable",
                    "Variable": attachment_param(
                        action_output_ref(token_uuid, "GitHubToken")
                    ),
                },
            },
        },
        # Format Today yyyy-MM-dd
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
        # Format Current ISO 8601 Timestamp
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
    ]

    # [1/6] Weight (last 30 days)
    w_lines_uuid = append_quantity_loop(
        actions,
        comment_text="[1/6] Weight (last 30 days, kg)",
        sample_type=loc["weight"],
        tag="weight",
        unit="kg",
        last_days=30,
        group_by_day=False,
        out_name="WeightLines",
    )

    # [2/6] Body Fat Percentage (last 30 days)
    bf_lines_uuid = append_quantity_loop(
        actions,
        comment_text="[2/6] Body Fat Percentage (last 30 days, %)",
        sample_type=loc["body_fat"],
        tag="bodyFat",
        unit="%",
        last_days=30,
        group_by_day=False,
        out_name="BodyFatLines",
    )

    # [3/6] Sleep intervals (last 7 days, excluding In Bed & Awake, Start ISO -> End ISO)
    actions.extend(
        [
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.comment",
                "WFWorkflowActionParameters": {
                    "WFCommentActionText": "[3/6] Overnight Sleep intervals (last 7 days)",
                },
            },
            health_filter_action(
                loc["sleep"],
                sleep_samples_uuid,
                "SleepSamples",
                last_days=7,
                extra_templates=[
                    {
                        "Operator": 5,  # Is Not
                        "Property": "Value",
                        "Removable": True,
                        "Unit": 4,
                        "VariableOverrides": {},
                        "Values": {
                            "Enumeration": {
                                "Value": loc["in_bed"],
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
                                "Value": loc["awake"],
                                "WFSerializationType": "WFStringSubstitutableState",
                            }
                        },
                    },
                ],
            ),
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.repeat.each",
                "WFWorkflowActionParameters": {
                    "GroupingIdentifier": sleep_grp_uuid,
                    "WFControlFlowMode": 0,
                    "WFInput": attachment_param(
                        action_output_ref(sleep_samples_uuid, "SleepSamples")
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.format.date",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "SleepStartISO",
                    "UUID": sleep_start_uuid,
                    "WFDate": attachment_param(
                        repeat_item_ref(
                            [
                                {
                                    "PropertyName": "Start Date",
                                    "PropertyUserInfo": 0,
                                    "Type": "WFPropertyVariableAggrandizement",
                                }
                            ]
                        )
                    ),
                    "WFDateFormatStyle": "ISO 8601",
                    "WFISO8601IncludeTime": True,
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.format.date",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "SleepEndISO",
                    "UUID": sleep_end_uuid,
                    "WFDate": attachment_param(
                        repeat_item_ref(
                            [
                                {
                                    "PropertyName": "End Date",
                                    "PropertyUserInfo": 0,
                                    "Type": "WFPropertyVariableAggrandizement",
                                }
                            ]
                        )
                    ),
                    "WFDateFormatStyle": "ISO 8601",
                    "WFISO8601IncludeTime": True,
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
                "WFWorkflowActionParameters": {
                    "UUID": sleep_line_uuid,
                    "WFTextActionText": token_string(
                        [
                            "sleep|",
                            action_output_ref(sleep_start_uuid, "SleepStartISO"),
                            "|",
                            action_output_ref(sleep_end_uuid, "SleepEndISO"),
                        ]
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.repeat.each",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "SleepLines",
                    "GroupingIdentifier": sleep_grp_uuid,
                    "UUID": sleep_lines_uuid,
                    "WFControlFlowMode": 2,
                },
            },
        ]
    )

    # [4/6] Active Energy (last 7 days, grouped by Day)
    kcal_lines_uuid = append_quantity_loop(
        actions,
        comment_text="[4/6] Active Energy (last 7 days, kcal grouped by Day)",
        sample_type=loc["active_energy"],
        tag="kcal",
        unit="kcal",
        last_days=7,
        group_by_day=True,
        out_name="KcalLines",
    )

    # [5/6] Steps (last 7 days, grouped by Day)
    steps_lines_uuid = append_quantity_loop(
        actions,
        comment_text="[5/6] Steps (last 7 days, deduplicated by Day)",
        sample_type=loc["steps"],
        tag="steps",
        unit="count",
        last_days=7,
        group_by_day=True,
        out_name="StepLines",
    )

    # [6/6] Exercise Minutes (last 7 days, grouped by Day)
    ex_lines_uuid = append_quantity_loop(
        actions,
        comment_text="[6/6] Exercise Minutes (last 7 days, grouped by Day)",
        sample_type=loc["exercise"],
        tag="exercise",
        unit="min",
        last_days=7,
        group_by_day=True,
        out_name="ExerciseLines",
    )

    # Assemble plain-text multi-day bundle -> single-line Base64 -> guaranteed-valid JSON
    actions.extend(
        [
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "RawRecords",
                    "UUID": raw_records_uuid,
                    "WFTextActionText": token_string(
                        [
                            action_output_ref(w_lines_uuid, "WeightLines"),
                            "\n",
                            action_output_ref(bf_lines_uuid, "BodyFatLines"),
                            "\n",
                            action_output_ref(sleep_lines_uuid, "SleepLines"),
                            "\n",
                            action_output_ref(kcal_lines_uuid, "KcalLines"),
                            "\n",
                            action_output_ref(steps_lines_uuid, "StepLines"),
                            "\n",
                            action_output_ref(ex_lines_uuid, "ExerciseLines"),
                        ]
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.base64encode",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "RecordsB64",
                    "UUID": records_b64_uuid,
                    "WFBase64LineBreakMode": "None",
                    "WFEncodeMode": "Encode",
                    "WFInput": attachment_param(
                        action_output_ref(raw_records_uuid, "RawRecords")
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "HealthJSON",
                    "UUID": json_uuid,
                    "WFTextActionText": token_string(
                        [
                            '{\n  "schema": "fittracker-apple-health-v2",\n  "updatedAt": "',
                            action_output_ref(iso_uuid, "NowISO"),
                            '",\n  "date": "',
                            action_output_ref(today_uuid, "TodayDate"),
                            '",\n  "recordsB64": "',
                            action_output_ref(records_b64_uuid, "RecordsB64"),
                            '"\n}',
                        ]
                    ),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.base64encode",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "EncodedJSON",
                    "UUID": b64_uuid,
                    "WFBase64LineBreakMode": "None",
                    "WFEncodeMode": "Encode",
                    "WFInput": attachment_param(
                        action_output_ref(json_uuid, "HealthJSON")
                    ),
                },
            },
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
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "PutBodyWithSha",
                    "UUID": put_body_sha_uuid,
                    "WFTextActionText": token_string(
                        [
                            '{"message":"Sync Apple Health v2 (',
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
        ]
    )

    append_response_verification(actions, put_res_sha_uuid, "PutResponse", loc)

    actions.extend(
        [
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
                "WFWorkflowActionParameters": {
                    "GroupingIdentifier": cond_group_uuid,
                    "WFControlFlowMode": 1,
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
                "WFWorkflowActionParameters": {
                    "CustomOutputName": "PutBodyNew",
                    "UUID": put_body_new_uuid,
                    "WFTextActionText": token_string(
                        [
                            '{"message":"Init Apple Health v2 (',
                            action_output_ref(today_uuid, "TodayDate"),
                            ')","content":"',
                            action_output_ref(b64_uuid, "EncodedJSON"),
                            '"}',
                        ]
                    ),
                },
            },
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
        ]
    )

    append_response_verification(actions, put_res_new_uuid, "InitResponse", loc)

    # Close ExistingSha If + handle missing GitHubToken Otherwise + close outer If
    actions.extend(
        [
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
                "WFWorkflowActionParameters": {
                    "GroupingIdentifier": cond_group_uuid,
                    "UUID": new_uuid(),
                    "WFControlFlowMode": 2,
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
                "WFWorkflowActionParameters": {
                    "GroupingIdentifier": token_guard_group,
                    "WFControlFlowMode": 1,
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.showresult",
                "WFWorkflowActionParameters": {
                    "Text": token_string([loc["missing_token_msg"]]),
                },
            },
            {
                "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
                "WFWorkflowActionParameters": {
                    "GroupingIdentifier": token_guard_group,
                    "UUID": new_uuid(),
                    "WFControlFlowMode": 2,
                },
            },
        ]
    )

    return {
        "WFQuickActionSurfaces": [],
        "WFWorkflowActions": actions,
        "WFWorkflowClientVersion": "2302.0.4",
        "WFWorkflowHasOutputFallback": False,
        "WFWorkflowHasShortcutInputVariables": False,
        "WFWorkflowIcon": {
            "WFWorkflowIconGlyphNumber": 59722,
            "WFWorkflowIconStartColor": 255,
        },
        "WFWorkflowImportQuestions": [
            {
                "ActionIndex": 1,
                "Category": "Parameter",
                "DefaultValue": "0xckhong/fittracker-backup",
                "ParameterKey": "WFTextActionText",
                "Text": loc["q1"],
            },
            {
                "ActionIndex": 2,
                "Category": "Parameter",
                "DefaultValue": "",
                "ParameterKey": "WFTextActionText",
                "Text": loc["q2"],
            },
        ],
        "WFWorkflowInputContentItemClasses": ["WFStringContentItem"],
        "WFWorkflowMinimumClientVersion": 900,
        "WFWorkflowMinimumClientVersionString": "900",
        "WFWorkflowOutputContentItemClasses": [],
        "WFWorkflowTypes": ["NCWidget", "Watch", "WFWorkflowTypeShowInSearch"],
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--out-dir",
        default="/tmp",
        help="Directory to write unsigned .wflow files",
    )
    args = parser.parse_args()
    os.makedirs(args.out_dir, exist_ok=True)
    for locale_key in ("zh-hk", "zh-tw", "en"):
        wf = build_workflow(locale_key)
        out_path = os.path.join(args.out_dir, f"fittracker_health_{locale_key}_unsigned.shortcut")
        with open(out_path, "wb") as f:
            plistlib.dump(wf, f, fmt=plistlib.FMT_BINARY)
        print(
            f"[{locale_key}] Generated unsigned workflow ({len(wf['WFWorkflowActions'])} actions) -> {out_path}"
        )


if __name__ == "__main__":
    main()
