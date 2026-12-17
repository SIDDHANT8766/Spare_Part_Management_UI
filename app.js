/* Beginner-friendly JavaScript for the InsightPro Spare Parts dashboard */

var STORAGE_KEY = "insightpro_spare_parts_v2";

var data = {};
var originalData = {};
var stockMode = "add";
var searchText = "";
var showAllWarehouse = false;
var showAllCritical = false;
var showAllNonCritical = false;
var toastTimer;

// Short helper to get an HTML element by its id.
function getElement(id) {
    return document.getElementById(id);
}

function copyData(value) {
    return JSON.parse(JSON.stringify(value));
}

function formatNumber(number) {
    return Number(number).toLocaleString("en-US");
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function showToast(message, type) {
    var toast = getElement("toast");

    toast.className = "toast toast-" + (type || "info");
    toast.textContent = message;
    toast.hidden = false;

    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
        toast.hidden = true;
    }, 3500);
}

function addAlert(type, title, message) {
    data.alerts.unshift({
        id: new Date().getTime(),
        type: type,
        title: title,
        message: message,
        time: "Just now",
        unread: true
    });

    data.alerts = data.alerts.slice(0, 12);
}

function loadData() {
    fetch("data.json")
        .then(function (response) {
            if (!response.ok) {
                throw new Error("Could not load data.json");
            }
            return response.json();
        })
        .then(function (jsonData) {
            originalData = copyData(jsonData);

            var savedData = localStorage.getItem(STORAGE_KEY);
            if (savedData) {
                data = JSON.parse(savedData);
            } else {
                data = copyData(originalData);
                saveData();
            }

            startDashboard();
        })
        .catch(function () {
            showToast("Could not load data.json. Please run the project with Live Server.", "error");
        });
}

function switchView(viewName) {
    var viewNames = {
        dashboard: "Dashboard",
        critical: "Critical Parts",
        "non-critical": "Non-Critical Parts"
    };

    if (!viewNames[viewName]) {
        viewName = "dashboard";
    }

    getElement("breadcrumbCurrent").textContent = viewNames[viewName];

    var sections = document.querySelectorAll(".view-section");
    for (var i = 0; i < sections.length; i++) {
        sections[i].hidden = sections[i].id !== "view-" + viewName;
    }

    var buttons = document.querySelectorAll("[data-view]");
    for (var j = 0; j < buttons.length; j++) {
        var active = buttons[j].getAttribute("data-view") === viewName;

        buttons[j].classList.toggle("is-active", active);
        buttons[j].classList.toggle("active", active);

        if (buttons[j].getAttribute("role") === "tab") {
            buttons[j].setAttribute("aria-selected", active);
        }
    }
}

function fillPartDropdowns() {
    var partSelect = getElement("stockPartSelect");
    var orderSelect = getElement("orderPartSelect");
    var addedParts = [];

    partSelect.innerHTML = "";
    orderSelect.innerHTML = "";

    for (var i = 0; i < data.warehouseParts.length; i++) {
        var part = data.warehouseParts[i];

        if (addedParts.indexOf(part.partNumber) === -1) {
            addedParts.push(part.partNumber);

            var option1 = document.createElement("option");
            option1.value = part.partNumber;
            option1.textContent = part.partNumber + " - " + part.name;
            partSelect.appendChild(option1);

            var option2 = document.createElement("option");
            option2.value = part.partNumber;
            option2.textContent = part.partNumber + " - " + part.name;
            orderSelect.appendChild(option2);
        }
    }

    updateStockPreview();
}

function updateStockPreview() {
    var partNumber = getElement("stockPartSelect").value;
    var warehouse = getElement("stockWarehouseSelect").value;
    var quantity = 0;

    for (var i = 0; i < data.warehouseParts.length; i++) {
        var part = data.warehouseParts[i];

        if (part.partNumber === partNumber && part.warehouse === warehouse) {
            quantity = part.qty;
            break;
        }
    }

    getElement("currentStockPreview").textContent = formatNumber(quantity) + " units";
}

function updateCriticalAvailability() {
    for (var i = 0; i < data.criticalParts.length; i++) {
        var criticalPart = data.criticalParts[i];

        if (!criticalPart.linkedPN) {
            continue;
        }

        var totalQuantity = 0;
        var totalTarget = 0;
        var hasLowStock = false;

        for (var j = 0; j < data.warehouseParts.length; j++) {
            var warehousePart = data.warehouseParts[j];

            if (warehousePart.partNumber === criticalPart.linkedPN) {
                totalQuantity += warehousePart.qty;
                totalTarget += warehousePart.targetQty || warehousePart.reorderLevel * 2;

                if (warehousePart.qty < warehousePart.reorderLevel) {
                    hasLowStock = true;
                }
            }
        }

        if (totalTarget > 0) {
            criticalPart.availability = Math.min(100, Math.round(totalQuantity / totalTarget * 100));
        }

        if (hasLowStock || criticalPart.availability < 70) {
            criticalPart.status = "Low Stock";
        } else {
            criticalPart.status = "Healthy";
        }
    }
}

function renderDashboard() {
    var totalQuantity = 0;
    var lowStockCount = 0;
    var mumbai = 0;
    var delhi = 0;
    var pune = 0;
    var targetQuantity = 0;
    var availableQuantity = 0;

    for (var i = 0; i < data.warehouseParts.length; i++) {
        var part = data.warehouseParts[i];

        totalQuantity += part.qty;
        targetQuantity += part.targetQty || part.qty || 1;
        availableQuantity += Math.min(part.qty, part.targetQty || part.qty);

        if (part.qty < part.reorderLevel) {
            lowStockCount++;
        }

        if (part.warehouse === "Mumbai (IN)") mumbai += part.qty;
        if (part.warehouse === "Delhi (IN)") delhi += part.qty;
        if (part.warehouse === "Pune (IN)") pune += part.qty;
    }

    getElement("kpiTotalInventory").textContent = formatNumber(totalQuantity);
    getElement("kpiTotalSkus").textContent = data.warehouseParts.length + " warehouse entries";
    getElement("kpiWarehouseBreakdown").textContent =
        "Mumbai: " + formatNumber(mumbai) +
        " • Delhi: " + formatNumber(delhi) +
        " • Pune: " + formatNumber(pune);

    var availability = targetQuantity ? (availableQuantity / targetQuantity * 100).toFixed(1) : "0.0";
    getElement("kpiAvailability").textContent = availability + "%";
    getElement("kpiAvailFormula").textContent =
        formatNumber(availableQuantity) + " / " + formatNumber(targetQuantity) + " target units";

    getElement("kpiPendingOrders").textContent = formatNumber(data.pendingOrders);
    getElement("kpiStockAlerts").textContent = formatNumber(lowStockCount);

    var selectedWarehouse = getElement("warehouseFilter").value;
    var warehouseLabel = selectedWarehouse === "ALL" ? "All Warehouses" : selectedWarehouse;
    getElement("heroWarehouse").textContent = warehouseLabel;

    var filteredParts = [];
    var lowItems = [];
    var warehouseQuantity = 0;
    var lowQuantity = 0;

    for (var j = 0; j < data.warehouseParts.length; j++) {
        var currentPart = data.warehouseParts[j];
        var matchesWarehouse = selectedWarehouse === "ALL" || currentPart.warehouse === selectedWarehouse;
        var text = (currentPart.partNumber + " " + currentPart.name + " " + currentPart.warehouse + " 78945612").toLowerCase();
        var matchesSearch = text.indexOf(searchText.toLowerCase()) !== -1;

        if (matchesWarehouse && matchesSearch) {
            filteredParts.push(currentPart);
            warehouseQuantity += currentPart.qty;

            if (currentPart.qty < currentPart.reorderLevel) {
                lowItems.push(currentPart);
                lowQuantity += currentPart.qty;
            }
        }
    }

    getElement("warehouseTotalSummary").textContent =
        "Total in " + warehouseLabel + ": " + formatNumber(warehouseQuantity) +
        " units across " + filteredParts.length + " parts";

    getElement("miniInStock").textContent = formatNumber(warehouseQuantity);
    getElement("miniOnOrder").textContent = formatNumber(data.onOrderBase);
    getElement("miniLowStock").textContent = lowItems.length + " (" + formatNumber(lowQuantity) + ")";

    var rows = filteredParts;
    if (!showAllWarehouse) {
        rows = filteredParts.slice(0, 5);
    }

    getElement("viewAllPartsBtn").textContent = showAllWarehouse ? "Show Top 5 Parts" : "View All Parts →";

    var tableHTML = "";
    for (var k = 0; k < rows.length; k++) {
        var rowPart = rows[k];
        var isLow = rowPart.qty < rowPart.reorderLevel;

        tableHTML += "<tr>" +
            "<td><strong>" + rowPart.partNumber + "</strong></td>" +
            "<td>" + rowPart.name + "</td>" +
            "<td>" + rowPart.warehouse + "</td>" +
            "<td><strong>" + formatNumber(rowPart.qty) + "</strong></td>" +
            "<td><span class='badge " + (isLow ? "badge-low" : "badge-ok") + "'>" +
            (isLow ? "Low Stock" : "In Stock") + "</span></td>" +
            "</tr>";
    }

    if (rows.length === 0) {
        tableHTML = "<tr><td colspan='5' class='empty-state'>No matching parts found.</td></tr>";
    }

    getElement("warehouseTableBody").innerHTML = tableHTML;
}

function renderPartTable(parts, tableId, showAll) {
    var filteredParts = [];
    var tableHTML = "";

    for (var i = 0; i < parts.length; i++) {
        var part = parts[i];
        var text = (part.name + " " + part.partNumber).toLowerCase();

        if (text.indexOf(searchText.toLowerCase()) !== -1) {
            filteredParts.push(part);
        }
    }

    var rows = showAll ? filteredParts : filteredParts.slice(0, 5);

    for (var j = 0; j < rows.length; j++) {
        var currentPart = rows[j];
        var healthy = currentPart.status === "Healthy";

        tableHTML += "<tr>" +
            "<td><div class='part-name-cell'><span class='part-mini-badge'>" + currentPart.code +
            "</span><span>" + currentPart.name + "</span></div></td>" +
            "<td>" + currentPart.partNumber + "</td>" +
            "<td><div class='avail-cell'><span>" + currentPart.availability +
            "%</span><div class='progress-track'><div class='progress-fill " +
            (healthy ? "fill-green" : "fill-amber") + "' style='width:" +
            currentPart.availability + "%'></div></div></div></td>" +
            "<td><span class='badge " + (healthy ? "badge-ok" : "badge-low") + "'>" +
            currentPart.status + "</span></td></tr>";
    }

    if (rows.length === 0) {
        tableHTML = "<tr><td colspan='4' class='empty-state'>No matching parts.</td></tr>";
    }

    getElement(tableId).innerHTML = tableHTML;
}

function renderLegend(elementId, items) {
    var html = "";

    for (var i = 0; i < items.length; i++) {
        html += "<li><span class='legend-label'><span class='legend-dot' style='background:" +
            items[i].color + "'></span><span>" + items[i].label +
            "</span></span><strong>" + items[i].pct + "</strong></li>";
    }

    getElement(elementId).innerHTML = html;
}

function renderOverview() {
    updateCriticalAvailability();

    renderPartTable(data.criticalParts, "criticalTableBody", showAllCritical);
    renderPartTable(data.nonCriticalParts, "nonCriticalTableBody", showAllNonCritical);

    var criticalTotal = 0;
    var criticalRisk = 0;
    for (var i = 0; i < data.criticalParts.length; i++) {
        criticalTotal += data.criticalParts[i].availability;
        if (data.criticalParts[i].status !== "Healthy") criticalRisk++;
    }

    var criticalAverage = data.criticalParts.length ? (criticalTotal / data.criticalParts.length).toFixed(1) : "0";
    getElement("critAvailPct").textContent = criticalAverage + "%";
    getElement("critAvailBar").style.width = criticalAverage + "%";
    getElement("critDonutPct").textContent = criticalAverage + "%";
    getElement("critRiskCount").textContent = criticalRisk;

    var nonCriticalTotal = 0;
    var nonCriticalRisk = 0;
    for (var j = 0; j < data.nonCriticalParts.length; j++) {
        nonCriticalTotal += data.nonCriticalParts[j].availability;
        if (data.nonCriticalParts[j].status !== "Healthy") nonCriticalRisk++;
    }

    var nonCriticalAverage = data.nonCriticalParts.length ? (nonCriticalTotal / data.nonCriticalParts.length).toFixed(1) : "0";
    getElement("nonCritAvailPct").textContent = nonCriticalAverage + "%";
    getElement("nonCritAvailBar").style.width = nonCriticalAverage + "%";
    getElement("nonCritDonutPct").textContent = nonCriticalAverage + "%";
    getElement("nonCritAttentionCount").textContent = nonCriticalRisk;

    renderLegend("critLegend", [
        { label: "Fuel System", pct: criticalAverage + "%", color: "#2563eb" },
        { label: "Lubrication System", pct: "96.0%", color: "#f97316" },
        { label: "Cooling System", pct: "97.2%", color: "#94a3b8" },
        { label: "Others", pct: "97.6%", color: "#0ea5e9" }
    ]);

    renderLegend("nonCritLegend", [
        { label: "External Covers", pct: "96.8%", color: "#2563eb" },
        { label: "Accessories", pct: "94.1%", color: "#f97316" },
        { label: "Identification", pct: "93.5%", color: "#94a3b8" },
        { label: "Others", pct: "95.0%", color: "#0ea5e9" }
    ]);

    var alertHTML = "";
    for (var k = 0; k < data.alerts.length && k < 3; k++) {
        var alert = data.alerts[k];
        alertHTML += "<div class='alert-row'>" +
            "<span class='alert-icon " + (alert.type === "warn" ? "alert-warn" : "alert-info") + "'>" +
            (alert.type === "warn" ? "!" : "i") + "</span><div><strong>" + alert.title +
            "</strong><p>" + alert.message + " &middot; " + alert.time + "</p></div></div>";
    }
    getElement("criticalAlertsList").innerHTML = alertHTML;
}

function renderNotifications() {
    var unreadCount = 0;
    var html = "";

    for (var i = 0; i < data.alerts.length; i++) {
        var alert = data.alerts[i];

        if (alert.unread) unreadCount++;

        html += "<div class='dropdown-item " + (alert.unread ? "is-unread" : "") + "'>" +
            "<strong>" + alert.title + "</strong><div>" + alert.message +
            "</div><span>" + alert.time + "</span></div>";
    }

    getElement("notifBadge").textContent = unreadCount;
    getElement("notifBadge").hidden = unreadCount === 0;
    getElement("notifList").innerHTML = html;
}

function renderAll() {
    renderDashboard();
    renderOverview();
    renderNotifications();
    updateStockPreview();
}

function changeStockMode(button) {
    var buttons = document.querySelectorAll(".seg-btn");

    for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.remove("is-active");
    }

    button.classList.add("is-active");
    stockMode = button.getAttribute("data-mode");

    var buttonText = "Add Stock";
    var reason = "Restock / Purchase";

    if (stockMode === "exit") {
        buttonText = "Record Exit";
        reason = "Inventory Audit";
    } else if (stockMode === "dispatch") {
        buttonText = "Dispatch Parts";
        reason = "Customer Dispatch";
    }

    getElement("stockSubmitLabel").textContent = buttonText;
    getElement("stockReasonSelect").value = reason;
}

function submitStock(event) {
    event.preventDefault();

    var partNumber = getElement("stockPartSelect").value;
    var warehouse = getElement("stockWarehouseSelect").value;
    var quantity = parseInt(getElement("stockQtyInput").value, 10);
    var reason = getElement("stockReasonSelect").value;
    var remarks = getElement("stockRemarksInput").value.trim();

    if (!partNumber || !warehouse || !reason || !quantity || quantity <= 0) {
        showToast("Please fill in all required fields.", "error");
        return;
    }

    var selectedPart = null;
    for (var i = 0; i < data.warehouseParts.length; i++) {
        var part = data.warehouseParts[i];

        if (part.partNumber === partNumber && part.warehouse === warehouse) {
            selectedPart = part;
            break;
        }
    }

    if (selectedPart === null) {
        var basePart = null;

        for (var j = 0; j < data.warehouseParts.length; j++) {
            if (data.warehouseParts[j].partNumber === partNumber) {
                basePart = data.warehouseParts[j];
                break;
            }
        }

        selectedPart = {
            partNumber: partNumber,
            name: basePart ? basePart.name : partNumber,
            warehouse: warehouse,
            qty: 0,
            reorderLevel: basePart ? basePart.reorderLevel : 150,
            targetQty: basePart ? basePart.targetQty : 500
        };

        data.warehouseParts.push(selectedPart);
    }

    if (stockMode !== "add" && selectedPart.qty < quantity) {
        showToast("Not enough stock available in " + warehouse + ".", "error");
        return;
    }

    if (stockMode === "add") {
        selectedPart.qty += quantity;
    } else {
        selectedPart.qty -= quantity;
    }

    if (stockMode === "dispatch" && data.pendingOrders > 0) {
        data.pendingOrders--;
    }

    var note = remarks ? " - " + remarks : "";

    if (stockMode === "add") 
    {
        addAlert("info", "Stock Added (" + partNumber + ")",
            "+" + formatNumber(quantity) + " units added to " + warehouse + " (" + reason + ")" + note);
        showToast("Added " + formatNumber(quantity) + " units of " + selectedPart.name + ".", "success");
    } else if (stockMode === "dispatch") {
        addAlert("info", "Dispatched (" + partNumber + ")",
            formatNumber(quantity) + " units dispatched from " + warehouse + " (" + reason + ")" + note);
        showToast("Dispatched " + formatNumber(quantity) + " units of " + selectedPart.name + ".", "dispatch");
    } else {
        addAlert(selectedPart.qty < selectedPart.reorderLevel ? "warn" : "info",
            "Stock Exit (" + partNumber + ")",
            "-" + formatNumber(quantity) + " units removed from " + warehouse + " (" + reason + ")" + note);
        showToast("Recorded stock exit from " + warehouse + ".", "info");
    }

    if (getElement("warehouseFilter").value !== "ALL") {
        getElement("warehouseFilter").value = warehouse;
    }

    saveData();
    renderAll();

    getElement("stockForm").reset();
    getElement("stockPartSelect").value = partNumber;
    getElement("stockWarehouseSelect").value = warehouse;
    updateStockPreview();
}

function closeOrderModal() {
    getElement("orderModal").hidden = true;
}

function submitOrder(event) {
    event.preventDefault();

    var partNumber = getElement("orderPartSelect").value;
    var warehouse = getElement("orderWarehouseSelect").value;
    var quantity = parseInt(getElement("orderQtyInput").value, 10);

    if (!quantity || quantity <= 0) {
        showToast("Enter a valid order quantity.", "error");
        return;
    }

    data.pendingOrders++;
    data.onOrderBase += quantity;

    addAlert("info", "New Parts Order (" + partNumber + ")",
        "Ordered " + formatNumber(quantity) + " units for " + warehouse);

    saveData();
    renderAll();
    closeOrderModal();

    showToast("Order placed for " + formatNumber(quantity) + " units.", "success");
}

function exportData() {
    var file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var link = document.createElement("a");
    var fileURL = URL.createObjectURL(file);

    link.href = fileURL;
    link.download = "data.json";
    link.click();

    URL.revokeObjectURL(fileURL);
    showToast("JSON file exported.", "success");
}

function resetData() {
    if (confirm("Reset spare parts data to the original values?")) {
        data = copyData(originalData);
        saveData();
        fillPartDropdowns();
        renderAll();
        showToast("Data has been reset.", "success");
    }
}

function startDashboard() {
    fillPartDropdowns();
    renderAll();

    var view = new URLSearchParams(window.location.search).get("view") || "dashboard";
    switchView(view);
}

/* Event listeners: connect buttons and inputs to their functions. */

getElement("sidebar-toggle-btn").addEventListener("click", function () {
    getElement("sidebar").classList.toggle("collapsed");
    document.querySelector(".main-wrapper").classList.toggle("sidebar-collapsed");
});

getElement("mobileMenuBtn").addEventListener("click", function () {
    getElement("sidebar").classList.toggle("collapsed");
    document.querySelector(".main-wrapper").classList.toggle("sidebar-collapsed");
});

var groupButtons = document.querySelectorAll(".nav-group-toggle");
for (var i = 0; i < groupButtons.length; i++) {
    groupButtons[i].addEventListener("click", function () {
        this.parentElement.classList.toggle("open");
    });
}

var viewButtons = document.querySelectorAll("[data-view]");
for (var j = 0; j < viewButtons.length; j++) {
    viewButtons[j].addEventListener("click", function () {
        switchView(this.getAttribute("data-view"));
    });
}

getElement("globalSearch").addEventListener("input", function () {
    searchText = this.value;
    getElement("clearSearchBtn").hidden = searchText === "";
    renderDashboard();
    renderOverview();
});

getElement("clearSearchBtn").addEventListener("click", function () {
    getElement("globalSearch").value = "";
    searchText = "";
    this.hidden = true;
    renderDashboard();
    renderOverview();
});

getElement("warehouseFilter").addEventListener("change", renderDashboard);

getElement("viewAllPartsBtn").addEventListener("click", function () {
    showAllWarehouse = !showAllWarehouse;
    renderDashboard();
});

var allButtons = document.querySelectorAll("[data-toggle-all]");
for (var k = 0; k < allButtons.length; k++) {
    allButtons[k].addEventListener("click", function () {
        var type = this.getAttribute("data-toggle-all");

        if (type === "critical") {
            showAllCritical = !showAllCritical;
            this.textContent = showAllCritical ? "Show Top 5" : "View All →";
        } else {
            showAllNonCritical = !showAllNonCritical;
            this.textContent = showAllNonCritical ? "Show Top 5" : "View All →";
        }

        renderOverview();
    });
}

var modeButtons = document.querySelectorAll(".seg-btn");
for (var m = 0; m < modeButtons.length; m++) {
    modeButtons[m].addEventListener("click", function () {
        changeStockMode(this);
    });
}

getElement("stockPartSelect").addEventListener("change", updateStockPreview);
getElement("stockWarehouseSelect").addEventListener("change", updateStockPreview);
getElement("stockForm").addEventListener("submit", submitStock);

getElement("notifBtn").addEventListener("click", function (event) {
    event.stopPropagation();
    getElement("notifPanel").hidden = !getElement("notifPanel").hidden;
});

getElement("openNotifFromAlerts").addEventListener("click", function (event) {
    event.stopPropagation();
    getElement("notifPanel").hidden = false;
    window.scrollTo(0, 0);
});

getElement("markReadBtn").addEventListener("click", function () {
    for (var i = 0; i < data.alerts.length; i++) {
        data.alerts[i].unread = false;
    }

    saveData();
    renderNotifications();
});

document.addEventListener("click", function (event) {
    var panel = getElement("notifPanel");
    var button = getElement("notifBtn");

    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) {
        panel.hidden = true;
    }
});

getElement("newOrderBtn").addEventListener("click", function () {
    getElement("orderModal").hidden = false;
});

getElement("closeOrderModal").addEventListener("click", closeOrderModal);
getElement("cancelOrderBtn").addEventListener("click", closeOrderModal);

getElement("orderModal").addEventListener("click", function (event) {
    if (event.target === getElement("orderModal")) {
        closeOrderModal();
    }
});

getElement("orderForm").addEventListener("submit", submitOrder);
getElement("exportJsonBtn").addEventListener("click", exportData);

getElement("refreshBtn").addEventListener("click", function () {
    loadData();
    showToast("Refreshing dashboard data...");
});

getElement("resetDemoBtn").addEventListener("click", resetData);

getElement("helpBtn").addEventListener("click", function () {
    showToast("Your spare parts information is saved in data.json and browser storage.");
});

/* Start the dashboard after loading the JSON file. */
loadData();
