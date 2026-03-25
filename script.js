// =====================================
// API URL
// Local:
const API = "http://127.0.0.1:5000";
//
// Deployment:
// apna Render backend URL yahan lagana
// =====================================
//const API = "https://ai-health-guardian.onrender.com";

// =====================================
// PAGE LOAD
// =====================================
window.onload = function () {
    restoreUser();
};

// =====================================
// RESTORE LOGGED-IN USER
// =====================================
function restoreUser() {
    const savedUser = localStorage.getItem("loggedInUser");

    if (savedUser) {
        document.getElementById("loginBox").innerHTML = `
            <div class="welcome-user">
                <span>Welcome, ${savedUser} 👋</span>
                <button class="danger-btn" onclick="logout()">Logout</button>
            </div>
        `;
    }
}

// =====================================
// SHOW / HIDE PASSWORD
// =====================================
function togglePassword() {
    const passwordInput = document.getElementById("password");
    const toggleBtn = document.querySelector(".toggle-password-btn");

    if (!passwordInput || !toggleBtn) return;

    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        toggleBtn.innerText = "Hide";
    } else {
        passwordInput.type = "password";
        toggleBtn.innerText = "Show";
    }
}

// =====================================
// SIGNUP
// =====================================
function signup() {
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();

    if (!username || !password) {
        alert("Please enter username and password.");
        return;
    }

    fetch(API + "/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
    })
    .then(res => res.json())
    .then(data => {
        alert(data.message);
    })
    .catch(error => {
        alert("Signup failed.");
        console.error(error);
    });
}

// =====================================
// LOGIN
// =====================================
function login() {
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();

    if (!username || !password) {
        alert("Please enter username and password.");
        return;
    }

    fetch(API + "/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
    })
    .then(res => res.json())
    .then(data => {
        alert(data.message);

        if (data.message === "Login success") {
            localStorage.setItem("loggedInUser", username);

            document.getElementById("loginBox").innerHTML = `
                <div class="welcome-user">
                    <span>Welcome, ${username} 👋</span>
                    <button class="danger-btn" onclick="logout()">Logout</button>
                </div>
            `;
        }
    })
    .catch(error => {
        alert("Login failed.");
        console.error(error);
    });
}

// =====================================
// LOGOUT
// =====================================
function logout() {
    localStorage.removeItem("loggedInUser");
    location.reload();
}

// =====================================
// TYPING EFFECT
// =====================================
function typeText(element, text, speed = 12) {
    element.innerHTML = "";
    element.classList.add("typing-cursor");

    let i = 0;

    function typing() {
        if (i < text.length) {
            element.innerHTML += text.charAt(i);
            i++;
            setTimeout(typing, speed);
        } else {
            element.classList.remove("typing-cursor");
        }
    }

    typing();
}

// =====================================
// LOADER DOTS
// =====================================
function startDots(dotsId) {
    const dots = document.getElementById(dotsId);
    let count = 0;

    return setInterval(() => {
        count = (count + 1) % 4;
        dots.innerText = ".".repeat(count);
    }, 400);
}

function stopDots(interval, dotsId) {
    clearInterval(interval);
    document.getElementById(dotsId).innerText = "";
}

// =====================================
// IMAGE PREVIEW
// =====================================
function previewImage(event) {
    const file = event.target.files[0];
    const preview = document.getElementById("preview");
    const previewText = document.getElementById("previewText");

    if (!file) {
        preview.style.display = "none";
        preview.src = "";
        previewText.style.display = "block";
        previewText.innerText = "No image selected";
        return;
    }

    const reader = new FileReader();

    reader.onload = function (e) {
        preview.src = e.target.result;
        preview.style.display = "block";
        previewText.style.display = "none";
    };

    reader.readAsDataURL(file);
}

// =====================================
// SEND MESSAGE TO AI
// =====================================
function sendMsg() {
    const username = localStorage.getItem("loggedInUser");
    const message = document.getElementById("msg").value.trim();
    const reply = document.getElementById("reply");
    const loading = document.getElementById("loading");

    if (!username) {
        alert("Please login first.");
        return;
    }

    if (!message) {
        alert("Please enter symptoms.");
        return;
    }

    reply.innerHTML = "";
    loading.style.display = "block";
    const dotInterval = startDots("dots");

    fetch(API + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            username: username,
            message: message
        })
    })
    .then(res => res.json())
    .then(data => {
        loading.style.display = "none";
        stopDots(dotInterval, "dots");
        typeText(reply, data.reply, 10);
    })
    .catch(error => {
        loading.style.display = "none";
        stopDots(dotInterval, "dots");
        reply.innerText = "Something went wrong.";
        console.error(error);
    });
}
// =====================================
// IMAGE ANALYSIS
// =====================================
function uploadImage() {
    const file = document.getElementById("image").files[0];
    const imgResult = document.getElementById("imgResult");
    const imgLoading = document.getElementById("imgLoading");

    if (!file) {
        alert("Please select an image first.");
        return;
    }

    const formData = new FormData();
    formData.append("image", file);

    imgResult.innerHTML = "";
    imgLoading.style.display = "block";
    const dotInterval = startDots("imgDots");

    fetch(API + "/analyze-image", {
        method: "POST",
        body: formData
    })
    .then(res => res.json())
    .then(data => {
        imgLoading.style.display = "none";
        stopDots(dotInterval, "imgDots");
        typeText(imgResult, `${data.result} (${data.confidence})`, 18);
    })
    .catch(error => {
        imgLoading.style.display = "none";
        stopDots(dotInterval, "imgDots");
        imgResult.innerText = "Image analysis failed.";
        console.error(error);
    });
}

// =====================================
// GENERATE PDF
// =====================================
function generatePDF() {
    const content = document.getElementById("reply").innerText.trim();

    if (!content) {
        alert("No AI response available for PDF.");
        return;
    }

    fetch(API + "/generate-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content })
    })
    .then(res => res.json())
    .then(data => {
        alert(data.message);
    })
    .catch(error => {
        alert("PDF generation failed.");
        console.error(error);
    });
}

// =====================================
// LOAD HISTORY
// =====================================
// =====================================
// LOAD HISTORY
// =====================================
function getHistory() {
    const username = localStorage.getItem("username");
    const historyBox = document.getElementById("historyBox");

    if (!username) {
        alert("Please login first.");
        return;
    }

    historyBox.innerHTML = "Loading history...";

    fetch(API + "/history/" + username)
        .then(res => res.json())
        .then(data => {
            historyBox.innerHTML = "";

            if (!data.history || !data.history.length) {
                historyBox.innerHTML = "<p>No history found.</p>";
                return;
            }

            data.history.forEach(item => {
                const div = document.createElement("div");
                div.className = "history-item";
                div.innerHTML = `
                    <p><strong>Input:</strong> ${item.input}</p>
                    <p><strong>Response:</strong> ${item.response}</p>
                `;
                historyBox.appendChild(div);
            });
        })
        .catch(error => {
            historyBox.innerHTML = "<p>Failed to load history.</p>";
            console.error(error);
        });
}