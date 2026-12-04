
// =====================================
// AGRISMART - COMPLETE JAVASCRIPT
// =====================================

const API_URL = "https://18pe1pm3p8.execute-api.eu-north-1.amazonaws.com/records";

// =====================================
// PAGE NAVIGATION
// =====================================

const navButtons = document.querySelectorAll("[data-page]");
const pages = document.querySelectorAll(".page");
const pageTitle = document.getElementById("pageTitle");

function openPage(pageName) {
  pages.forEach(page => {
    page.classList.toggle("active-page", page.id === pageName);
  });

  navButtons.forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName &&
      button.classList.contains("nav")
    );
  });

  const titles = {
    dashboard: "Dashboard",
    fields: "Field Management",
    weather: "Weather Forecast",
    soil: "Soil Monitoring",
    irrigation: "Irrigation Management",
    reports: "Reports & Analytics",
    settings: "Settings"
  };

  pageTitle.textContent = titles[pageName] || "Dashboard";
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (pageName === "reports") {
    loadReports();
  }
}

navButtons.forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

// =====================================
// DATE
// =====================================

document.getElementById("todayDate").textContent =
  new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

// =====================================
// NOTIFICATIONS
// =====================================

document.getElementById("notificationBtn").addEventListener("click", () => {
  alert("Farm notification:\nSoil moisture is decreasing. Please check Field C.");
});

// =====================================
// FIELD MANAGEMENT - AWS
// =====================================

const modal = document.getElementById("modal");

document.getElementById("addFieldBtn").addEventListener("click", () => {
  modal.classList.add("show");
});

document.getElementById("closeModal").addEventListener("click", () => {
  modal.classList.remove("show");
});

modal.addEventListener("click", event => {
  if (event.target === modal) {
    modal.classList.remove("show");
  }
});

// CREATE FIELD ROW
function addFieldRow(name, crop, area, moisture) {
  const row = document.createElement("tr");

  [name, crop, area + " Acres", moisture].forEach(value => {
    const cell = document.createElement("td");
    cell.textContent = value ?? "";
    row.appendChild(cell);
  });

  const statusCell = document.createElement("td");
  const status = document.createElement("span");

  status.className = "status warning-status";
  status.textContent = "Pending";

  statusCell.appendChild(status);
  row.appendChild(statusCell);

  document.getElementById("fieldTable").appendChild(row);
}

// UPDATE FIELD COUNT
function updateFieldCount(count) {
  document.getElementById("fieldCount").textContent = count;

  const reportFields = document.getElementById("reportFields");

  if (reportFields) {
    reportFields.textContent = count;
  }
}

// =====================================
// NEW: UPDATE IRRIGATION FIELD DROPDOWN
// =====================================

function updateIrrigationDropdown(fields) {
  const fieldSelect = document.getElementById("fieldSelect");

  if (!fieldSelect) return;

  const previousSelection = fieldSelect.value;

  // Remove old options
  fieldSelect.innerHTML = "";

  // Add placeholder
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = fields.length
    ? "Select a field"
    : "No fields available";

  fieldSelect.appendChild(placeholder);

  // Add AWS field names
  fields.forEach(field => {
    if (!field.fieldName) return;

    const option = document.createElement("option");
    option.value = field.fieldName;
    option.textContent = field.fieldName;

    fieldSelect.appendChild(option);
  });

  // Restore previous selection if it still exists
  if (fields.some(field => field.fieldName === previousSelection)) {
    fieldSelect.value = previousSelection;
  }

  // Disable dropdown if there are no fields
  fieldSelect.disabled = fields.length === 0;
}

// LOAD FIELDS FROM AWS
async function loadFields() {
  const tableBody = document.getElementById("fieldTable");

  try {
    const response = await fetch(API_URL);

    if (!response.ok) {
      throw new Error("Unable to load AWS records");
    }

    const records = await response.json();

    if (!Array.isArray(records)) {
      throw new Error("Invalid AWS response format");
    }

    tableBody.innerHTML = "";

    const fields = records.filter(record =>
      record.recordType === "field"
    );

    fields.forEach(record => {
      const area = Number.parseFloat(record.area);

      addFieldRow(
        record.fieldName,
        record.crop,
        Number.isFinite(area) ? area : record.area,
        record.moisture || "Not measured"
      );
    });

    updateFieldCount(fields.length);

    // NEW: Populate dropdown using AWS fields
    updateIrrigationDropdown(fields);

    if (fields.length === 0) {
      tableBody.innerHTML =
        '<tr><td colspan="5">No fields saved yet.</td></tr>';
    }

    console.log("AWS fields loaded:", fields);

  } catch (error) {
    console.error("Loading fields failed:", error);

    document.getElementById("fieldMessage").textContent =
      "Unable to load fields from AWS.";

    const fieldSelect = document.getElementById("fieldSelect");

    if (fieldSelect) {
      fieldSelect.innerHTML =
        '<option value="">Unable to load fields</option>';
      fieldSelect.disabled = true;
    }
  }
}

// SAVE NEW FIELD TO AWS
document.getElementById("confirmField").addEventListener("click", async () => {
  const name = document.getElementById("newFieldName").value.trim();
  const crop = document.getElementById("newCropName").value.trim();
  const area = Number(document.getElementById("newArea").value);
  const message = document.getElementById("fieldMessage");

  if (!name || !crop || !Number.isFinite(area) || area <= 0) {
    message.textContent = "Please enter valid details in all fields.";
    return;
  }

  message.textContent = "Saving field to AWS...";

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        recordType: "field",
        fieldName: name,
        crop: crop,
        area: area + " Acres",
        moisture: "Not measured"
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "AWS save failed");
    }

    // Refresh fields and irrigation dropdown
    await loadFields();

    document.getElementById("newFieldName").value = "";
    document.getElementById("newCropName").value = "";
    document.getElementById("newArea").value = "";

    message.textContent = "Field saved successfully to AWS!";

    await loadReports();

    setTimeout(() => {
      modal.classList.remove("show");
      message.textContent = "";
    }, 1200);

  } catch (error) {
    console.error("Saving field failed:", error);
    message.textContent = "Save failed: " + error.message;
  }
});

// =====================================
// FORECAST FILTER
// =====================================

document.getElementById("forecastPeriod").addEventListener("change", event => {
  const chart = document.getElementById("moistureChart");

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const values = [80, 74, 68, 62, 55, 48, 42];

  chart.innerHTML = "";

  const selectedDays = Number(event.target.value);

  days.slice(0, selectedDays).forEach((day, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "bar-wrap";

    const bar = document.createElement("div");
    bar.className = "bar";

    if (index === 5) bar.classList.add("warning");
    if (index === 6) bar.classList.add("danger");

    bar.style.height = values[index] + "%";

    const label = document.createElement("span");
    label.textContent = day;

    wrapper.append(bar, label);
    chart.appendChild(wrapper);
  });
});

// =====================================
// IRRIGATION MANAGEMENT - AWS
// =====================================

document.getElementById("saveIrrigation").addEventListener("click", async () => {
  const field = document.getElementById("fieldSelect").value;
  const date = document.getElementById("irrigationDate").value;
  const amount = Number(document.getElementById("waterAmount").value);
  const message = document.getElementById("irrigationMessage");

  if (!field || !date || !Number.isFinite(amount) || amount <= 0) {
    message.textContent = "Please enter valid irrigation details.";
    return;
  }

  message.textContent = "Saving irrigation plan to AWS...";

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        recordType: "irrigation",
        fieldName: field,
        irrigationDate: date,
        waterAmount: amount,
        waterUnit: "mm"
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Could not save irrigation plan");
    }

    message.textContent =
      "Irrigation plan saved successfully to AWS!";

    console.log("Irrigation saved:", result);

    await loadReports();

  } catch (error) {
    console.error("Irrigation save failed:", error);
    message.textContent = "Save failed: " + error.message;
  }
});

// =====================================
// REPORTS & ANALYTICS - AWS
// =====================================

async function loadReports() {
  const fieldTable = document.getElementById("reportFieldTable");
  const irrigationTable = document.getElementById("reportIrrigationTable");
  const reportConnection = document.getElementById("reportConnection");

  if (!fieldTable || !irrigationTable) {
    console.error("Reports HTML elements are missing.");
    return;
  }

  try {
    fieldTable.innerHTML =
      '<tr><td colspan="4">Loading field data...</td></tr>';

    irrigationTable.innerHTML =
      '<tr><td colspan="3">Loading irrigation data...</td></tr>';

    if (reportConnection) {
      reportConnection.textContent = "Checking...";
    }

    const response = await fetch(API_URL);

    if (!response.ok) {
      throw new Error("Unable to load reports from AWS");
    }

    const records = await response.json();

    if (!Array.isArray(records)) {
      throw new Error("Invalid AWS response format");
    }

    const fields = records.filter(record =>
      record.recordType === "field"
    );

    const irrigations = records.filter(record =>
      record.recordType === "irrigation"
    );

    document.getElementById("reportFields").textContent =
      fields.length;

    document.getElementById("reportIrrigations").textContent =
      irrigations.length;

    if (reportConnection) {
      reportConnection.textContent = "Connected";
    }

    updateFieldCount(fields.length);

    // FIELD REPORT
    fieldTable.innerHTML = "";

    if (fields.length === 0) {
      fieldTable.innerHTML =
        '<tr><td colspan="4">No field records found.</td></tr>';
    } else {
      fields.forEach(field => {
        const row = document.createElement("tr");

        [
          field.fieldName,
          field.crop,
          field.area,
          field.moisture || "Not measured"
        ].forEach(value => {
          const cell = document.createElement("td");
          cell.textContent = value ?? "";
          row.appendChild(cell);
        });

        fieldTable.appendChild(row);
      });
    }

    // IRRIGATION HISTORY
    irrigationTable.innerHTML = "";

    if (irrigations.length === 0) {
      irrigationTable.innerHTML =
        '<tr><td colspan="3">No irrigation plans found.</td></tr>';
    } else {
      irrigations.forEach(plan => {
        const row = document.createElement("tr");

        [
          plan.fieldName,
          plan.irrigationDate,
          `${plan.waterAmount ?? ""} ${plan.waterUnit || "mm"}`
        ].forEach(value => {
          const cell = document.createElement("td");
          cell.textContent = value ?? "";
          row.appendChild(cell);
        });

        irrigationTable.appendChild(row);
      });
    }

    console.log("AWS reports loaded successfully:", {
      fields,
      irrigations
    });

  } catch (error) {
    console.error("Reports loading failed:", error);

    if (reportConnection) {
      reportConnection.textContent = "Failed";
    }

    fieldTable.innerHTML =
      '<tr><td colspan="4">Unable to load field data.</td></tr>';

    irrigationTable.innerHTML =
      '<tr><td colspan="3">Unable to load irrigation data.</td></tr>';
  }
}

// =====================================
// PRINT REPORT
// =====================================

document.getElementById("printReport").addEventListener("click", () => {
  window.print();
});

// =====================================
// SAVE SETTINGS
// =====================================

document.getElementById("saveSettings").addEventListener("click", () => {
  const farm = document.getElementById("farmName").value.trim();
  const location = document.getElementById("farmLocation").value.trim();
  const farmer = document.getElementById("farmerName").value.trim();

  if (!farm || !location) {
    document.getElementById("settingsMessage").textContent =
      "Please enter the farm name and location.";
    return;
  }

  document.querySelector(".top-actions span").textContent = "📍 " + farm;

  document.getElementById("settingsMessage").textContent =
    "Settings updated successfully!" +
    (farmer ? " Welcome, " + farmer + "!" : "");
});

// =====================================
// TEST AWS CONNECTION
// =====================================

async function testAgriSmartAPI() {
  try {
    const response = await fetch(API_URL);

    if (!response.ok) {
      throw new Error("API request failed");
    }

    const data = await response.json();

    console.log("AWS Connected Successfully:", data);

  } catch (error) {
    console.error("AWS Connection Failed:", error);
  }
}

// =====================================
// LOAD DATA WHEN WEBSITE OPENS
// =====================================

loadFields();
testAgriSmartAPI();
