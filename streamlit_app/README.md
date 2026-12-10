# AI-Powered Data Analytics Advisor (Python + Streamlit + Pandas + Google Gemini API)

A professional, advisory-only analytics application that inspects uploaded CSV and Excel datasets using Pandas and leverages the Google Gemini API (`google-genai` SDK) to dynamically identify analytical objectives, map target/input variables, and rank suitable machine learning algorithms without restricting recommendations to any predefined list.

## Project Structure

```text
streamlit_app/
├── app.py                # Main Streamlit UI, file uploader, EDA tabs, and report downloads
├── analyzer.py           # Automated Pandas schema, missingness, duplicate, outlier & correlation engine
├── gemini_advisor.py     # Google Gemini API client with structured Pydantic output schema
├── report_generator.py   # Markdown and standalone printable HTML report builder
├── requirements.txt      # Python dependencies
└── README.md             # Setup and deployment guide
```

## 1. Local Setup & Execution

```bash
# 1. Create and activate a virtual environment
python3 -m venv .venv
source .venv/bin/activate        # On Windows: .venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure your Google Gemini API key
export GEMINI_API_KEY="your-gemini-api-key"
# Optional: override model (defaults to gemini-2.5-flash)
export GEMINI_MODEL="gemini-2.5-flash"

# 4. Run Streamlit
streamlit run app.py
```

## 2. Deploy to Streamlit Community Cloud

1. Push the `streamlit_app/` directory to a GitHub repository.
2. Go to [share.streamlit.io](https://share.streamlit.io) and click **New app**.
3. Select your repository, branch, and set **Main file path** to `streamlit_app/app.py`.
4. Open **Advanced settings → Secrets** and add:
   ```toml
   GEMINI_API_KEY = "your-gemini-api-key"
   ```
5. Click **Deploy**. Streamlit Community Cloud automatically installs `requirements.txt` and hosts the application.

## 3. Deploy with Docker / Cloud Run

Create a `Dockerfile` inside `streamlit_app/`:

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8501
CMD ["streamlit", "run", "app.py", "--server.port=8501", "--server.address=0.0.0.0"]
```

Build and run:

```bash
docker build -t data-analytics-advisor .
docker run -p 8501:8501 -e GEMINI_API_KEY="your-gemini-api-key" data-analytics-advisor
```
