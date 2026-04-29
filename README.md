# WIPL 55 MW Solar Data Sheet

Modern React app for daily solar plant data entry with light 3D UI and Google Sheets integration.

## Run Locally

1. Install dependencies:
   - `npm install`
2. Create `.env` from `.env.example` and set your deployed Apps Script URL.
3. Start the app:
   - `npm run dev`

## Google Sheets Integration (Apps Script)

Use this Apps Script code bound to your Google Sheet:

```javascript
function doGet(e) {
  // Quick connection test — visit the /exec URL in browser to confirm it works
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, message: "Script is live!" })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Sheet1");

  // Supports both application/json and text/plain (no-cors mode)
  var raw = e.postData.contents;
  var data = JSON.parse(raw);

  var rowData = [
    data.timestamp,
    data.date,
    data.totalInvGen,
    data.totalGenMeter,
    data.netPowerExport,
    data.peakPowerGenerated,
    data.cuf,
    data.pr,
    data.invYield,
    data.auxConsumption,
    data.auxConsumptionPercentage,
    data.acLosses,
    data.reactivePowerImport,
    data.reactivePowerExport,
    data.moduleTemperature,
    data.ambientTemperature,
    data.windSpeed,
    data.irridiation,
    data.giiWms1,
    data.giiWms2,
    data.giiWms3,
    data.giiAvg,
    data.avgFrequency,
    data.sunRiseTime,
    data.sunSetTime
  ];

  // Helper to find if the date already exists in Column B (Column index 2)
  var lastRow = sheet.getLastRow();
  var rowIndex = -1;
  
  if (lastRow > 0) {
    // getDisplayValues() gets the text exactly as shown to easily match "DD/MM/YYYY" format
    var dateColumn = sheet.getRange(1, 2, lastRow, 1).getDisplayValues();
    for (var i = 0; i < dateColumn.length; i++) {
        // Find existing date match
        if (dateColumn[i][0] === String(data.date)) {
            rowIndex = i + 1; // GS row index is 1-based
            break;
        }
    }
  }

  if (rowIndex > 0) {
    // Overwrite existing row
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    // Append new row
    sheet.appendRow(rowData);
  }

  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, message: rowIndex > 0 ? "Overwritten" : "Saved" })
  ).setMimeType(ContentService.MimeType.JSON);
}
```

### Deployment Steps
1. In your Google Sheet → **Extensions → Apps Script**
2. Paste the code above → Save
3. **Deploy → New deployment → Web app**
4. Execute as: **Me** | Who has access: **Anyone**
5. Copy the `/exec` URL → paste into `.env`

> ⚠️ After any code change, always create a **New Deployment** — editing existing deployments won't update the live URL.
