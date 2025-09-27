from flask import Flask, request, jsonify
from flask_cors import CORS
import google.generativeai as genai
import json
import re
import os
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

app = Flask(__name__)
CORS(app)

# --- Configuration ---
# Load the API key from the environment variable
API_KEY = os.getenv("GOOGLE_API_KEY")

# Check if the API key is loaded and then configure Gemini
if not API_KEY:
    print("Error: GOOGLE_API_KEY environment variable not set.")
    # You might want to exit or handle this case more gracefully
else:
    # --- FIX: This block is now correctly indented inside the 'else' ---
    try:
        genai.configure(api_key=API_KEY)
        # --- FIX: Use the stable 'gemini-pro' model ---
        model = genai.GenerativeModel('gemini-2.5-flash')
        print("Gemini model configured successfully.")
    except Exception as e:
        print(f"Error configuring Gemini API: {e}")

# --- Core Logic Functions ---
def get_advice_from_gemini(interests, skills, academic_background):
    """
    Generates a structured JSON response for career guidance.
    """
    prompt = f"""
    You are an expert career advisor for Indian students. Based on the profile below, generate a response in a strict JSON format. Do not include any text outside of the JSON object.

    Student Profile:
    - Interests: {interests}
    - Skills: {skills}
    - Academic Background: {academic_background}

    JSON Structure to follow:
    {{
      "introduction": "A brief, encouraging intro based on the user's profile.",
      "careerPaths": [
        {{
          "rank": 1,
          "title": "Name of Career Path 1",
          "description": "A detailed paragraph about this career.",
          "suitability": "Excellent/Good/Fair - explain why it's a good fit for the user."
        }},
        {{
          "rank": 2,
          "title": "Name of Career Path 2",
          "description": "A detailed paragraph about this career.",
          "suitability": "Excellent/Good/Fair - explain why it's a good fit for the user."
        }},
        {{
          "rank": 3,
          "title": "Name of Career Path 3",
          "description": "A detailed paragraph about this career.",
          "suitability": "Excellent/Good/Fair - explain why it's a good fit for the user."
        }}
      ],
      "detailedRoadmap": {{
        "title": "Detailed Roadmap for the #1 Recommended Career",
        "steps": [
            "Step 1: Foundational Skills to learn...",
            "Step 2: Intermediate Concepts...",
            "Step 3: Advanced Topics and Projects..."
        ]
      }},
      "motivationalMessage": "A final, encouraging closing message."
    }}
    """
    try:
        response = model.generate_content(prompt)
        
        # Robust JSON parsing
        match = re.search(r'\{.*\}', response.text, re.DOTALL)
        if match:
            json_text = match.group(0)
            return json.loads(json_text)
        else:
            raise ValueError("No valid JSON object found in the AI response.")

    except Exception as e:
        print(f"Error processing Gemini response: {e}")
        return {"error": "Failed to generate valid advice. Please try again."}

def get_follow_up_answer(context, question):
    """
    Answers a follow-up question based on the initial advice context.
    """
    prompt = f"""
    You are a helpful career advisor assistant. Based on the career guidance context provided below, answer the user's follow-up question concisely.

    --- CONTEXT ---
    {context}
    --- END CONTEXT ---

    User's Question: "{question}"

    Your Answer:
    """
    try:
        response = model.generate_content(prompt)
        return response.text
    except Exception as e:
        return f"An error occurred: {e}"

# --- API Endpoints ---
@app.route('/advice', methods=['POST'])
def get_advice_endpoint():
    data = request.get_json()
    if not all(k in data for k in ['interests', 'skills', 'background']):
        return jsonify({'error': 'Missing fields'}), 400

    advice_json = get_advice_from_gemini(data['interests'], data['skills'], data['background'])
    return jsonify(advice_json)

@app.route('/follow-up', methods=['POST'])
def follow_up_endpoint():
    data = request.get_json()
    if not all(k in data for k in ['context', 'question']):
        return jsonify({'error': 'Missing context or question'}), 400
    
    answer = get_follow_up_answer(data['context'], data['question'])
    return jsonify({'answer': answer})

def get_quiz_from_gemini(skill):
    """
    Generates a quiz for a given skill using the Gemini API.
    """
    prompt = f"""
    You are an expert quiz creator. Generate 5 multiple-choice questions to test an intermediate understanding of the skill: {skill}.
    Return the response as a single, strict JSON object. Do not include any text outside of the JSON object.
    
    The JSON object should have a single key "questions" which is an array of question objects.
    Each question object must have three keys:
    1. "question": A string containing the question text.
    2. "options": An array of 4 strings representing the possible answers.
    3. "correctAnswerIndex": An integer (0-3) representing the index of the correct answer in the "options" array.

    Example format:
    {{
      "questions": [
        {{
          "question": "What is a variable?",
          "options": ["A", "B", "C", "D"],
          "correctAnswerIndex": 2
        }}
      ]
    }}
    """
    try:
        response = model.generate_content(prompt)
        # Use regex to be safe, just like in the advice function
        match = re.search(r'\{.*\}', response.text, re.DOTALL)
        if match:
            json_text = match.group(0)
            return json.loads(json_text)
        else:
            raise ValueError("No valid JSON object found in the AI response for the quiz.")
    except Exception as e:
        print(f"Error generating quiz from Gemini: {e}")
        return {"error": "Failed to generate a valid quiz."}

@app.route('/generate-quiz', methods=['POST'])
def generate_quiz_endpoint():
    data = request.get_json()
    if not data or 'skill' not in data:
        return jsonify({'error': 'Skill is missing'}), 400
    
    skill = data['skill']
    quiz_json = get_quiz_from_gemini(skill)
    return jsonify(quiz_json)

import fitz  # PyMuPDF
import docx

def extract_text(file_stream, filename):
    text = ""
    if filename.endswith('.pdf'):
        with fitz.open(stream=file_stream.read(), filetype='pdf') as doc:
            for page in doc:
                text += page.get_text()
    elif filename.endswith('.docx'):
        doc = docx.Document(file_stream)
        for para in doc.paragraphs:
            text += para.text + "\n"
    return text

def get_resume_analysis(resume_text):
    prompt = f"""
    You are an expert career coach and resume reviewer. Analyze the following resume text and provide structured feedback.
    The feedback must be in a strict JSON format. Do not include any text outside the JSON object.

    The JSON object must have the following keys:
    1. "summary": A brief, one-paragraph overview of the candidate's profile.
    2. "strengths": A JSON array of strings, with each string being a key strength of the resume (e.g., "Strong use of action verbs," "Clear project impacts").
    3. "improvements": A JSON array of strings, with each string being a specific, actionable suggestion for improvement (e.g., "Quantify achievements in the experience section with numbers," "Add a skills section with specific technologies").
    4. "overallRating": An integer from 1 to 10, where 10 is an exceptional resume and 1 is a poor resume.

    Resume Text:
    ---
    {resume_text}
    ---
    """
    try:
        response = model.generate_content(prompt)
        match = re.search(r'\{.*\}', response.text, re.DOTALL)
        if match:
            return json.loads(match.group(0))
        else:
            raise ValueError("No valid JSON feedback found in the AI response.")
    except Exception as e:
        print(f"Error getting resume analysis from Gemini: {e}")
        return {"error": "Failed to get AI analysis."}

@app.route('/analyze-resume', methods=['POST'])
def analyze_resume_endpoint():
    if 'resume' not in request.files:
        return jsonify({'error': 'No resume file found'}), 400

    file = request.files['resume']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400

    if file and (file.filename.endswith('.pdf') or file.filename.endswith('.docx')):
        try:
            resume_text = extract_text(file, file.filename)
            if not resume_text.strip():
                return jsonify({'error': 'Could not extract text from the resume.'}), 500
            
            analysis = get_resume_analysis(resume_text)
            return jsonify(analysis)
        except Exception as e:
            return jsonify({'error': f'An error occurred: {str(e)}'}), 500
    else:
        return jsonify({'error': 'Invalid file type. Please upload a .pdf or .docx file.'}), 400

if __name__ == '__main__':
    app.run(debug=True, port=5000)