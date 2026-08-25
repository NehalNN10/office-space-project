FROM node:20-slim

WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .

EXPOSE 5173
# This forces the container to grab the correct Linux native bindings at runtime
CMD ["sh", "-c", "npm install @rolldown/binding-linux-arm64-gnu && npm run dev -- --host 0.0.0.0"]