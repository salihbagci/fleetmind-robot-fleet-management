FROM node:22-slim AS web
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html main.tsx tsconfig.json style.css ./
RUN npm run build
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py engine.py health.py planner.py ./
COPY --from=web /app/dist ./dist
CMD ["python","-m","uvicorn","server:app","--host","0.0.0.0","--port","8000"]
