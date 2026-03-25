from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import os
from dotenv import load_dotenv
import google.generativeai as genai
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet

# =========================
# LOAD ENV
# =========================
load_dotenv()

# =========================
# FLASK APP
# =========================
app = Flask(__name__)

# Deployment-ready CORS
# Local testing + deployed frontend URL can be added here
allowed_origins = [
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "http://127.0.0.1:5501",
    "http://localhost:5501",
    "null"  # for direct file opening in browser sometimes
]

frontend_url = os.getenv("FRONTEND_URL")
if frontend_url:
    allowed_origins.append(frontend_url)

CORS(app, resources={r"/*": {"origins": allowed_origins}}, supports_credentials=True)

# =========================
# GEMINI CONFIG
# =========================
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "YOUR_GEMINI_API_KEY")
genai.configure(api_key=GEMINI_API_KEY)

# =========================
# PATHS
# =========================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(BASE_DIR, ".."))
DB_FOLDER = os.path.join(PROJECT_ROOT, "database")
DB_PATH = os.path.join(DB_FOLDER, "data.db")
REPORT_PATH = os.path.join(DB_FOLDER, "report.pdf")

os.makedirs(DB_FOLDER, exist_ok=True)

# =========================
# DATABASE INIT
# =========================
def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # Users table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    """)

    # Chat history table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            user_input TEXT NOT NULL,
            ai_response TEXT NOT NULL
        )
    """)

    conn.commit()
    conn.close()

init_db()

# =========================
# HOME ROUTE
# =========================
@app.route("/", methods=["GET"])
def home():
    return jsonify({"message": "AI Smart Health Guardian backend is running"})


# =========================
# SIGNUP
# =========================
@app.route("/signup", methods=["POST"])
def signup():
    try:
        data = request.get_json()
        username = data.get("username", "").strip()
        password = data.get("password", "").strip()

        if not username or not password:
            return jsonify({"message": "Username and password are required"}), 400

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        cursor.execute(
            "INSERT INTO users (username, password) VALUES (?, ?)",
            (username, password)
        )

        conn.commit()
        conn.close()

        return jsonify({"message": "Signup success"})

    except sqlite3.IntegrityError:
        return jsonify({"message": "Username already exists"}), 400
    except Exception as e:
        return jsonify({"message": f"Error: {str(e)}"}), 500


# =========================
# LOGIN
# =========================
@app.route("/login", methods=["POST"])
def login():
    try:
        data = request.get_json()
        username = data.get("username", "").strip()
        password = data.get("password", "").strip()

        if not username or not password:
            return jsonify({"message": "Username and password are required"}), 400

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        cursor.execute(
            "SELECT * FROM users WHERE username = ? AND password = ?",
            (username, password)
        )
        user = cursor.fetchone()

        conn.close()

        if user:
            return jsonify({"message": "Login success", "username": username})
        else:
            return jsonify({"message": "Invalid credentials"}), 401

    except Exception as e:
        return jsonify({"message": f"Error: {str(e)}"}), 500


# =========================
# AI CHAT
# =========================
@app.route("/chat", methods=["POST"])
def chat():
    try:
        data = request.get_json()
        username = data.get("username", "").strip()
        message = data.get("message", "").strip()

        if not username or not message:
            return jsonify({"reply": "Username and message are required"}), 400

        # Safe demo medical prompt
        prompt = f"""
You are an AI medical assistant for a student hackathon demo.

User symptoms:
{message}

Instructions:
- Use simple language
- Do not give a final medical diagnosis
- Give:
  1. Possible condition
  2. Basic care advice
  3. When to consult a doctor
- Keep the answer clear and short
"""

        model = genai.GenerativeModel("gemini-1.5-flash")
        response = model.generate_content(prompt)
        reply_text = getattr(response, "text", "No response from AI.")

        # Save history
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO history (username, user_input, ai_response) VALUES (?, ?, ?)",
            (username, message, reply_text)
        )
        conn.commit()
        conn.close()

        return jsonify({"reply": reply_text})

    except Exception as e:
        return jsonify({"reply": f"Error: {str(e)}"}), 500


# =========================
# HISTORY
# =========================
@app.route("/history/<username>", methods=["GET"])
def history(username):
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        cursor.execute("""
            SELECT user_input, ai_response
            FROM history
            WHERE username = ?
            ORDER BY id DESC
        """, (username,))

        rows = cursor.fetchall()
        conn.close()

        result = [{"input": row[0], "response": row[1]} for row in rows]
        return jsonify(result)

    except Exception as e:
        return jsonify({"message": f"Error: {str(e)}"}), 500


# =========================
# IMAGE ANALYSIS (DEMO)
# =========================
@app.route("/analyze-image", methods=["POST"])
def analyze_image():
    try:
        if "image" not in request.files:
            return jsonify({"result": "No image uploaded", "confidence": "0%"}), 400

        file = request.files["image"]

        if file.filename == "":
            return jsonify({"result": "Please select an image", "confidence": "0%"}), 400

        # NOTE:
        # This is currently a demo response.
        # Later you can connect a real vision model here.
        result = "Possible skin irritation or infection (demo result)"
        confidence = "85%"

        return jsonify({
            "result": result,
            "confidence": confidence
        })

    except Exception as e:
        return jsonify({"result": f"Error: {str(e)}", "confidence": "0%"}), 500


# =========================
# PDF REPORT GENERATION
# =========================
@app.route("/generate-report", methods=["POST"])
def generate_report():
    try:
        data = request.get_json()
        content = data.get("content", "").strip()

        if not content:
            return jsonify({"message": "No content available for PDF"}), 400

        pdf = SimpleDocTemplate(REPORT_PATH)
        styles = getSampleStyleSheet()

        story = []
        story.append(Paragraph("AI Smart Health Guardian Report", styles["Title"]))
        story.append(Spacer(1, 12))
        story.append(Paragraph(content.replace("\n", "<br/>"), styles["BodyText"]))

        pdf.build(story)

        return jsonify({"message": "Report generated successfully"})

    except Exception as e:
        return jsonify({"message": f"Error: {str(e)}"}), 500


# =========================
# RUN APP
# =========================
if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)