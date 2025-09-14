// Feature panel switching logic
function showFeature(feature) {
    document.getElementById('panel-extract').classList.toggle('active', feature === 'extract');
    document.getElementById('panel-all').classList.toggle('active', feature === 'all');
    document.getElementById('panel-hierarchy').classList.toggle('active', feature === 'hierarchy');
    document.getElementById('feature-extract').classList.toggle('active', feature === 'extract');
    document.getElementById('feature-all').classList.toggle('active', feature === 'all');
    document.getElementById('feature-hierarchy').classList.toggle('active', feature === 'hierarchy');
}
showFeature('extract');

// File name and remove logic for all features
function updateFileName(feature) {
    const fileInput = document.getElementById(
        feature === 'extract' ? "jsonFileInput" :
        feature === 'all' ? "jsonFileInputAll" :
        "jsonFileInputHierarchy"
    );
    const fileNameSpan = document.getElementById("selectedFileName-" + feature);
    const removeBtn = document.getElementById("removeFileBtn-" + feature);
    const customLabel = document.getElementById("customFileLabel-" + feature);
    if (fileInput.files.length > 0) {
        fileNameSpan.textContent = fileInput.files[0].name;
        removeBtn.style.display = "inline-flex";
        customLabel.textContent = "Change File";
    } else {
        fileNameSpan.textContent = "";
        removeBtn.style.display = "none";
        customLabel.textContent = "Choose File";
    }
}
function removeSelectedFile(feature) {
    const fileInput = document.getElementById(
        feature === 'extract' ? "jsonFileInput" :
        feature === 'all' ? "jsonFileInputAll" :
        "jsonFileInputHierarchy"
    );
    fileInput.value = "";
    updateFileName(feature);
    document.getElementById("errorMessage-" + feature).textContent = "";
    if (feature === 'hierarchy') {
        document.getElementById("hierarchyContainer").innerHTML = "";
        document.getElementById("jsonOutputContainer").style.display = "none";
    } else {
        document.getElementById("resultsTable-" + feature).innerHTML = "";
    }
}

// Spinner control
function showSpinner(show) {
    document.getElementById('spinnerOverlay').style.display = show ? 'flex' : 'none';
}

// Feature 1: Extraction logic for Start Label and Second Label
function extractRowGroupData(jsonObj) {
    const rowGroups = new Map();
    function walk(node, currentGroup = null) {
        if (typeof node !== 'object' || node === null) return;
        if (node.type === 'Row Group' && node.title) {
            currentGroup = node.title;
            if (!rowGroups.has(currentGroup)) {
                rowGroups.set(currentGroup, { startLabels: new Set(), secondLabels: new Set() });
            }
        }
        if (currentGroup && node.useForTemplateMatching === true && node.labelText) {
            if (node._parentType === 'firstLabel') {
                rowGroups.get(currentGroup).startLabels.add(node.labelText);
            } else if (node._parentType === 'secondLabel') {
                rowGroups.get(currentGroup).secondLabels.add(node.labelText);
            } else {
                if (node.type === 'firstLabel') {
                    rowGroups.get(currentGroup).startLabels.add(node.labelText);
                } else if (node.type === 'secondLabel') {
                    rowGroups.get(currentGroup).secondLabels.add(node.labelText);
                }
            }
        }
        for (let key in node) {
            if (typeof node[key] === 'object' && node[key] !== null) {
                let parentType = null;
                if (key === 'firstLabel') parentType = 'firstLabel';
                if (key === 'secondLabel') parentType = 'secondLabel';
                if (parentType) {
                    if (Array.isArray(node[key])) {
                        node[key].forEach(child => {
                            if (typeof child === 'object' && child !== null) {
                                child._parentType = parentType;
                            }
                        });
                    } else if (typeof node[key] === 'object') {
                        node[key]._parentType = parentType;
                    }
                }
                walk(node[key], currentGroup);
            }
        }
    }
    walk(jsonObj);
    return Array.from(rowGroups.entries())
        .map(([title, { startLabels, secondLabels }]) => ({
            title,
            startLabel: Array.from(startLabels).join(", "),
            secondLabel: Array.from(secondLabels).join(", ")
        }))
        .filter(row => row.startLabel || row.secondLabel);
}
function handleProcessExtract() {
    const fileInput = document.getElementById("jsonFileInput");
    const errorDiv = document.getElementById("errorMessage-extract");
    const resultsTableBody = document.getElementById("resultsTable-extract");
    const processBtn = document.getElementById("processBtn-extract");
    errorDiv.textContent = "";
    resultsTableBody.innerHTML = "";
    if (fileInput.files.length === 0) {
        errorDiv.textContent = "Please select a JSON file.";
        return;
    }
    processBtn.disabled = true;
    showSpinner(true);
    setTimeout(() => {
        const reader = new FileReader();
        reader.onload = function (event) {
            try {
                const jsonData = JSON.parse(event.target.result);
                const extractedData = extractRowGroupData(jsonData);
                if (extractedData.length === 0) {
                    errorDiv.textContent = "No Row Groups with template matching labels were found.";
                    showSpinner(false);
                    processBtn.disabled = false;
                    return;
                }
                extractedData.forEach(({ title, startLabel, secondLabel }) => {
                    const row = document.createElement("tr");
                    row.innerHTML = `<td>${title}</td><td>${startLabel}</td><td>${secondLabel}</td>`;
                    row.style.opacity = 0;
                    resultsTableBody.appendChild(row);
                    setTimeout(() => { row.style.opacity = 1; }, 100);
                });
            } catch (e) {
                errorDiv.textContent = "Invalid JSON file. Please check the file contents.";
            }
            showSpinner(false);
            processBtn.disabled = false;
        };
        reader.readAsText(fileInput.files[0]);
    }, 500);
}

// Feature 2: Extract all items table with Left/Right Labels and Form Recognizer Key
function extractAllItems(jsonObj) {
    const results = [];
    function getLabels(arr) {
        if (!Array.isArray(arr)) return "";
        return arr.map(obj => obj && obj.labelText ? obj.labelText : "").filter(Boolean).join(", ");
    }
    function walk(node) {
        if (typeof node !== 'object' || node === null) return;
        if (node.type && node.title) {
            let startLabel = "";
            let endLabel = "";
            let formRecognizerKey = "";
            let leftLabels = "";
            let rightLabels = "";
            if (node.firstLabel) {
                if (Array.isArray(node.firstLabel)) {
                    startLabel = node.firstLabel.map(l => l.labelText || "").filter(Boolean).join(", ");
                } else if (typeof node.firstLabel === 'object' && node.firstLabel.labelText) {
                    startLabel = node.firstLabel.labelText;
                }
            }
            if (node.secondLabel) {
                if (Array.isArray(node.secondLabel)) {
                    endLabel = node.secondLabel.map(l => l.labelText || "").filter(Boolean).join(", ");
                } else if (typeof node.secondLabel === 'object' && node.secondLabel.labelText) {
                    endLabel = node.secondLabel.labelText;
                }
            }
            leftLabels = getLabels(node.leftLabels);
            rightLabels = getLabels(node.rightLabels);
            if (Array.isArray(node.formRecognizerTextKeys)) {
                formRecognizerKey = node.formRecognizerTextKeys.filter(Boolean).join(", ");
            }
            results.push({
                type: node.type,
                title: node.title,
                startLabel,
                endLabel,
                leftLabels,
                rightLabels,
                formRecognizerKey
            });
        }
        for (let key in node) {
            if (typeof node[key] === 'object' && node[key] !== null) {
                walk(node[key]);
            }
        }
    }
    walk(jsonObj);
    return results;
}
function handleProcessAll() {
    const fileInput = document.getElementById("jsonFileInputAll");
    const errorDiv = document.getElementById("errorMessage-all");
    const resultsTableBody = document.getElementById("resultsTable-all");
    const processBtn = document.getElementById("processBtn-all");
    errorDiv.textContent = "";
    resultsTableBody.innerHTML = "";
    if (fileInput.files.length === 0) {
        errorDiv.textContent = "Please select a JSON file.";
        return;
    }
    processBtn.disabled = true;
    showSpinner(true);
    setTimeout(() => {
        const reader = new FileReader();
        reader.onload = function (event) {
            try {
                const jsonData = JSON.parse(event.target.result);
                const extractedData = extractAllItems(jsonData);
                if (extractedData.length === 0) {
                    errorDiv.textContent = "No items found in the JSON.";
                    showSpinner(false);
                    processBtn.disabled = false;
                    return;
                }
                extractedData.forEach(({ type, title, startLabel, endLabel, leftLabels, rightLabels, formRecognizerKey }) => {
                    const row = document.createElement("tr");
                    row.innerHTML = `<td>${type}</td><td>${title}</td><td>${startLabel}</td><td>${endLabel}</td><td>${leftLabels}</td><td>${rightLabels}</td><td>${formRecognizerKey}</td>`;
                    row.style.opacity = 0;
                    resultsTableBody.appendChild(row);
                    setTimeout(() => { row.style.opacity = 1; }, 100);
                });
            } catch (e) {
                errorDiv.textContent = "Invalid JSON file. Please check the file contents.";
            }
            showSpinner(false);
            processBtn.disabled = false;
        };
        reader.readAsText(fileInput.files[0]);
    }, 500);
}

// Export to Excel for Feature 2
function exportTableToExcel(tableId) {
    const table = document.getElementById(tableId);
    if (!table) {
        alert('Export failed: Table not found.');
        return;
    }
    if (!table.tBodies[0] || table.tBodies[0].rows.length === 0) {
        alert('Export failed: Table is empty.');
        return;
    }
    let csv = [];
    // Add header row
    let headerRow = [];
    for (let th of table.tHead.rows[0].cells) {
        let text = th.innerText.replace(/"/g, '""');
        headerRow.push('"' + text + '"');
    }
    csv.push(headerRow.join(","));
    // Add data rows
    for (let row of table.tBodies[0].rows) {
        let rowData = [];
        for (let cell of row.cells) {
            let text = cell.innerText.replace(/"/g, '""');
            rowData.push('"' + text + '"');
        }
        csv.push(rowData.join(","));
    }
    let csvContent = csv.join("\n");
    let blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    let link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "results.csv";
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
        document.body.removeChild(link);
    }, 100);
    alert('Export successful!');
}

// Feature 3: Hierarchy Viewer
let lastHierarchyJson = null;
function handleProcessHierarchy() {
    const fileInput = document.getElementById("jsonFileInputHierarchy");
    const textareaInput = document.getElementById('jsonHierarchyInput').value.trim();
    const errorDiv = document.getElementById('errorMessage-hierarchy');
    const container = document.getElementById('hierarchyContainer');
    errorDiv.textContent = '';
    container.innerHTML = '';
    function showTree(jsonObj) {
        container.innerHTML = '';
        container.appendChild(createCollapsibleTreeNode('', jsonObj));
    }
    if (fileInput.files.length > 0) {
        const reader = new FileReader();
        reader.onload = function (event) {
            errorDiv.textContent = '';
            const fileContent = event.target.result;
            if (!fileContent.trim()) {
                errorDiv.textContent = 'File is empty.';
                return;
            }
            try {
                const jsonObj = JSON.parse(fileContent);
                lastHierarchyJson = jsonObj;
                showTree(jsonObj);
            } catch (e) {
                errorDiv.textContent = 'Invalid JSON file: ' + e.message;
            }
        };
        reader.readAsText(fileInput.files[0], 'UTF-8');
    } else if (textareaInput) {
        let jsonObj = null;
        try {
            jsonObj = JSON.parse(textareaInput);
        } catch (e) {
            errorDiv.textContent = 'Invalid JSON. Please check your input.';
            return;
        }
        lastHierarchyJson = jsonObj;
        showTree(jsonObj);
    } else {
        errorDiv.textContent = 'Please upload a JSON file or paste your Form Recognizer JSON response.';
    }
}

function copyHierarchyJson() {
    const container = document.getElementById('hierarchyContainer');
    if (!container) return;
    // Generate tree-like text from the DOM
    function traverseTree(node, indent = '') {
        let result = '';
        for (let child of node.children) {
            if (child.classList.contains('tree-node')) {
                // Find key and leaf/value
                const keySpan = child.querySelector('.tree-key');
                const leafSpan = child.querySelector('.tree-leaf');
                const toggle = child.querySelector('.tree-toggle');
                let line = indent;
                if (toggle) {
                    line += toggle.textContent + ' ';
                }
                if (keySpan) {
                    line += keySpan.textContent;
                }
                if (leafSpan) {
                    line += leafSpan.textContent;
                }
                result += line + '\n';
                // Recursively process children
                const details = Array.from(child.children).find(c => c.tagName === 'DIV');
                if (details) {
                    result += traverseTree(details, indent + '    ');
                }
            }
        }
        return result;
    }
    const treeText = traverseTree(container);
    if (treeText) {
        navigator.clipboard.writeText(treeText);
        alert('JSON copied to clipboard!');
    }
}
function createTreeNode(key, value) {
    // ...existing code...
}

function createCollapsibleTreeNode(key, value) {
    const node = document.createElement('div');
    node.className = 'tree-node';
    if (typeof value === 'object' && value !== null) {
        const toggle = document.createElement('span');
        toggle.className = 'tree-toggle';
        toggle.textContent = '▶';
        let expanded = false;
        const keySpan = document.createElement('span');
        keySpan.className = 'tree-key';
        keySpan.textContent = key ? key + ': ' : '';
        toggle.onclick = function() {
            expanded = !expanded;
            details.style.display = expanded ? 'block' : 'none';
            toggle.textContent = expanded ? '▼' : '▶';
        };
        node.appendChild(toggle);
        node.appendChild(keySpan);
        const details = document.createElement('div');
        details.style.display = 'none';
        if (Array.isArray(value)) {
            value.forEach((item, idx) => {
                details.appendChild(createCollapsibleTreeNode(`[${idx}]`, item));
            });
        } else {
            for (const k in value) {
                details.appendChild(createCollapsibleTreeNode(k, value[k]));
            }
        }
        node.appendChild(details);
    } else {
        const keySpan = document.createElement('span');
        keySpan.className = 'tree-key';
        keySpan.textContent = key ? key + ': ' : '';
        const leafSpan = document.createElement('span');
        leafSpan.className = 'tree-leaf';
        leafSpan.textContent = value;
        node.appendChild(keySpan);
        node.appendChild(leafSpan);
    }
    return node;
}
