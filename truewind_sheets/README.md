# Google Sheets API Setup

This folder gives us a direct way to manage the Truewind prospecting sheet from the local workspace.

## What this supports

- read the `Primary` tab
- import a CSV into `Primary` or `Completed`
- move rows marked `Completed` from `Primary` to `Completed`
- upsert companies from a CSV keyed on the `Company` column

## 1. Create a Google Cloud project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project or use an existing one.
3. Enable the `Google Sheets API`.

## 2. Create a service account

1. Go to `APIs & Services` -> `Credentials`.
2. Click `Create Credentials` -> `Service account`.
3. Give it a simple name like `truewind-sheets-bot`.
4. Create a JSON key and download it.

Save that JSON file somewhere in this workspace, for example:

`/Users/xaviermarco/Documents/Playground/truewind_sheets/service_account.json`

## 3. Share the sheet with the service account

Open the JSON key and copy the `client_email` value.

Share this Google Sheet with that email as an `Editor`:

`https://docs.google.com/spreadsheets/d/1YB82dMpvYbwimkh4ATyDD26b7fbI_Fn0F_d7EPgAeu0/edit?gid=0#gid=0`

## 4. Install dependencies

```bash
cd /Users/xaviermarco/Documents/Playground
python3 -m pip install --target truewind_sheets/.vendor -r truewind_sheets/requirements.txt
```

## 5. Set environment variables

```bash
export GOOGLE_SERVICE_ACCOUNT_FILE=/Users/xaviermarco/Documents/Playground/truewind_sheets/service_account.json
export GOOGLE_SHEET_ID=1YB82dMpvYbwimkh4ATyDD26b7fbI_Fn0F_d7EPgAeu0
```

If you want, add those to your shell profile or `.env`.

## 6. Example commands

Show the current `Primary` tab:

```bash
python3 truewind_sheets/google_sheets_sync.py show --tab Primary
```

Replace `Primary` with the seeded target list:

```bash
python3 truewind_sheets/google_sheets_sync.py import-csv outputs/truewind/sheets/linkedin_primary_targets.csv --tab Primary --replace
```

Replace `Completed` with the completed template:

```bash
python3 truewind_sheets/google_sheets_sync.py import-csv outputs/truewind/sheets/linkedin_completed_targets.csv --tab Completed --replace
```

Move all rows whose `Status` is `Completed`:

```bash
python3 truewind_sheets/google_sheets_sync.py move-completed
```

Upsert companies from a refreshed CSV:

```bash
python3 truewind_sheets/google_sheets_sync.py upsert-company outputs/truewind/sheets/linkedin_primary_targets.csv --tab Primary
```

## Notes

- The `upsert-company` command expects the CSV header to match the sheet header exactly.
- The script keys updates on the `Company` column.
- Once the service account is shared on the sheet, I can use these commands to keep the list current.
