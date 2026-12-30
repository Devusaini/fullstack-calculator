// DOM elements
const currentDisplay = document.getElementById("current");
const previousDisplay = document.getElementById("previous");
const noteInput = document.getElementById("calculation-note");
const historyList = document.getElementById("history-list");
const searchInput = document.getElementById("search-history");

const chatMessages = document.getElementById("chat-messages");
const chatInput = document.getElementById("chat-input");
const sendChatBtn = document.getElementById("send-chat-btn");
const micBtn = document.getElementById("mic-btn");
const voiceToggleBtn = document.getElementById("voice-toggle-btn");

const API_URL = "your-backend-api-url"; // Replace with your actual backend API URL

// Calculator & Voice state
let currentValue = "0";
let firstOperand = null;
let operator = null;
let waitingForSecondOperand = false;
let history = [];
let nextHistoryId = 1;
let isVoiceEnabled = true;

// Load history from LocalStorage (Fallback baseline)
try {
    const savedHistory = localStorage.getItem("calculatorHistory");
    if (savedHistory) {
        const parsedHistory = JSON.parse(savedHistory);
        if (Array.isArray(parsedHistory)) {
            history = parsedHistory;
        }
    }
} catch (error) {
    console.error("Unable to load history:", error);
    history = [];
}

// Display Update Function
function updateDisplay() {
    currentDisplay.textContent = currentValue;
}

// Number Input Handling
function inputNumber(number) {
    if (number === "00" && currentValue === "0") {
        number = "0";
    }

    if (currentValue === "Error") {
        currentValue = "0";
    }
    if (waitingForSecondOperand) {
        currentValue = number === "." ? "0." : number;
        waitingForSecondOperand = false;
        updateDisplay();
        return;
    }
    if (number === "." && currentValue.includes(".")) {
        return;
    }
    if (number === ".") {
        currentValue += ".";
    } else {
        currentValue = currentValue === "0"
            ? number
            : currentValue + number;
    }
    updateDisplay();
}

// Local Calculation function (Fallback)
function calculate(a, b, operation) {
    switch (operation) {
        case "+":
            return a + b;
        case "-":
            return a - b;
        case "*":
            return a * b;
        case "/":
            return b === 0 ? null : a / b;
        default:
            return b;
    }
}

// Backend API Integration Function
async function calculateBackend(a, b, operation) {
    try {
        const response = await fetch(`${API_URL}/calculate`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                first_operand: Number(a),
                second_operand: Number(b),
                operator: operation
            })
        });

        if (!response.ok) {
            return null;
        }

        const data = await response.json();
        return data.result;
    } catch (error) {
        console.error("Server connection failed:", error);
        return null;
    }   
}

// Format result
function formatResult(value) {
    if (!Number.isFinite(value)) {
        return "Error";
    }
    return String(Number(value.toPrecision(12)));
}

// Operation selection handling
function chooseOperator(nextOperator) {
    const inputValue = Number(currentValue);

    if (currentValue === "Error") {
        return;
    }

    if (operator && waitingForSecondOperand) {
        operator = nextOperator;
        previousDisplay.textContent = `${firstOperand} ${operator}`;
        return;
    }

    if (firstOperand === null) {
        firstOperand = inputValue;
    } else if (operator) {
        const result = calculate(firstOperand, inputValue, operator);
        if (result === null) {
            currentValue = "Error";
            resetCalculation();
            updateDisplay();
            return;
        }
        currentValue = formatResult(result);
        firstOperand = Number(currentValue);
    }

    operator = nextOperator;
    waitingForSecondOperand = true;
    previousDisplay.textContent = `${firstOperand} ${operator}`;
}

// Equal button - Instant UI & Async History Sync
async function performCalculation() {
    if (operator === null || firstOperand === null) {
        return;
    }

    const secondOperand = Number(currentValue);
    if (!Number.isFinite(secondOperand)) {
        return;
    }

    const expression = `${firstOperand} ${operator} ${secondOperand}`;
    previousDisplay.textContent = expression + " =";

    // Try backend calculation, fallback to client JS if server is down
    let result = await calculateBackend(firstOperand, secondOperand, operator);
    if (result === null) {
        result = calculate(firstOperand, secondOperand, operator);
    }

    if (result === null) {
        currentValue = "Error";
    } else {
        currentValue = formatResult(result);

        // Add to history and refresh table instantly
        await addHistory(expression, currentValue, noteInput.value.trim());
    }

    firstOperand = null;
    operator = null;
    waitingForSecondOperand = true;

    updateDisplay();
}

// Reset state
function resetCalculation() {
    firstOperand = null;
    operator = null;
}

// Clear button
function clearCalculator() {
    currentValue = "0";
    resetCalculation();
    waitingForSecondOperand = false;
    noteInput.value = "";
    updateDisplay();
    previousDisplay.textContent = "";
}

// Delete button
function deleteLast() {
    if (waitingForSecondOperand || currentValue === "Error") {
        return;
    }

    currentValue = currentValue.length > 1 ? currentValue.slice(0, -1) : "0";
    if (currentValue === "-") {
        currentValue = "0";
    }

    updateDisplay();
}

// Percentage button
function applyPercent() {
    if (currentValue === "Error") {
        return;
    }
    currentValue = formatResult(Number(currentValue) / 100);
    updateDisplay();
}

// Load history from backend DB
async function loadHistoryFromBackend() {
    try {
        const response = await fetch(`${API_URL}/history`);
        if (response.ok) {
            history = await response.json();
            renderHistory();
        }
    } catch (error) {
        renderHistory();
    }
}

// Add history item with UI render guaranteed
async function addHistory(expression, result, note) {
    const fullExpression = `${expression} = ${result}`;
    const record = {
        id: Date.now(),
        expression: fullExpression,
        note: note
    };

    // Immediate local update so user sees history right away
    history.unshift(record);
    renderHistory();
    saveHistory();

    // Background sync with FastAPI Backend DB
    try {
        fetch(`${API_URL}/history`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                expression: fullExpression,
                note: note
            })
        });
    } catch (e) {
        console.warn("Backend sync failed, stored locally.");
    }

    noteInput.value = "";
}

// Render history list to HTML Table
function renderHistory() {
    historyList.innerHTML = "";
    const searchTerm = searchInput.value.toLowerCase();

    const filteredHistory = history.filter(item => {
        return (
            item.expression.toLowerCase().includes(searchTerm) ||
            (item.note || "").toLowerCase().includes(searchTerm)
        );
    }) 
    .slice(0, 10);

    filteredHistory.forEach((item, index) => {
        const row = document.createElement("tr");

        const numberCell = document.createElement("td");
        numberCell.textContent = index + 1;

        const expressionCell = document.createElement("td");
        expressionCell.textContent = item.expression;

        const noteCell = document.createElement("td");
        noteCell.textContent = item.note || "-";

        const deleteCell = document.createElement("td");
        const deleteButton = document.createElement("button");
        deleteButton.textContent = "🗑";
        deleteButton.dataset.deleteId = item.id;
        deleteButton.setAttribute("aria-label", "Delete history entry");

        deleteCell.appendChild(deleteButton);
        row.append(numberCell, expressionCell, noteCell, deleteCell);
        historyList.appendChild(row);
    });
}

// Save to localStorage
function saveHistory() {
    localStorage.setItem("calculatorHistory", JSON.stringify(history));
}

// AI Voice Output (Text-to-Speech)
function speakReply(text) {
    if (!isVoiceEnabled || !("speechSynthesis" in window) || !text) return;

    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*#$`\\]/g, " ");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = "hi-IN";
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
}

// Voice On/Off Toggle Button
if (voiceToggleBtn) {
    voiceToggleBtn.addEventListener("click", () => {
        isVoiceEnabled = !isVoiceEnabled;
        voiceToggleBtn.setAttribute("aria-pressed", String(isVoiceEnabled));
        voiceToggleBtn.textContent = isVoiceEnabled ? "🔊" : "🔇";
        if (!isVoiceEnabled && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
        }
    });
}

// AI Math Assistant Chat Functions
function appendChatMessage(text, senderClass) {
    if (!chatMessages) return;
    const div = document.createElement("div");
    div.className = `chat-msg ${senderClass}`;
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function sendChatMessage() {
    if (!chatInput || !sendChatBtn) return;
    const message = chatInput.value.trim();
    if (!message) return;

    appendChatMessage(message, "user-msg");
    chatInput.value = "";
    sendChatBtn.disabled = true;

    const contextText =
        previousDisplay && previousDisplay.textContent
            ? `${previousDisplay.textContent} ${currentValue}`
            : currentValue;

    try {
        const response = await fetch(`${API_URL}/chat`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: message,
                current_calculation: contextText
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const replyText = data.reply || "Koi reply nahi aaya.";
        appendChatMessage(replyText, "bot-msg");
        speakReply(replyText);
    } catch (error) {
        console.error("Chat error:", error);
        const fallbackMsg =
            "AI server se connect nahi ho paya. Kripya thodi der baad try karein.";
        appendChatMessage(fallbackMsg, "bot-msg");
        speakReply(fallbackMsg);
    } finally {
        sendChatBtn.disabled = false;
    }
}

if (sendChatBtn) {
    sendChatBtn.addEventListener("click", sendChatMessage);
}

if (chatInput) {
    chatInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            sendChatMessage();
        }
    });
}

// Keypad event listener
document.querySelector(".keypad").addEventListener("click", async function(event) {
    event.preventDefault();

    const button = event.target.closest("button");
    if (!button) return;

    if (button.dataset.number !== undefined) {
        inputNumber(button.dataset.number);
        return;
    }

    if (button.dataset.operator) {
        chooseOperator(button.dataset.operator);
        return;
    }

    const action = button.dataset.action;
    if (action === "clear") {
        clearCalculator();
    } else if (action === "delete") {
        deleteLast();
    } else if (action === "equals") {
        await performCalculation();
    } else if (action === "percent") {
        applyPercent();
    }
});

// Search filter
searchInput.addEventListener("input", renderHistory);

// Delete entry listener
historyList.addEventListener("click", function(event) {
    const button = event.target.closest("[data-delete-id]");
    if (!button) return;

    const id = Number(button.dataset.deleteId);
    history = history.filter(item => item.id !== id);
    saveHistory();
    renderHistory();
});

// Clear All history listener
document.getElementById("clear-history").addEventListener("click", async function() {
    try {
        await fetch(`${API_URL}/history`, { method: "DELETE" });
    } catch (e) {}

    history = [];
    saveHistory();
    renderHistory();
});

// Keyboard shortcuts listener
document.addEventListener("keydown", async (event) => {
    if (
        event.target === noteInput ||
        event.target === searchInput ||
        event.target === chatInput
    ) {
        return;
    }

    const key = event.key;

    if (/^[0-9]$/.test(key)) {
        inputNumber(key);
    } else if (key === ".") {
        inputNumber(".");
    } else if (["+", "-", "*", "/"].includes(key)) {
        chooseOperator(key);
    } else if (key === "Enter" || key === "=") {
        event.preventDefault();
        await performCalculation();
    } else if (key === "Backspace") {
        deleteLast();
    } else if (key === "Escape") {
        clearCalculator();
    } else if (key === "%") {
        applyPercent();
    }
});

// Startup Init
updateDisplay();
loadHistoryFromBackend();