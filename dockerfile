FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY server ./server
COPY migrations ./migrations

EXPOSE 3000

CMD ["npm", "run", "server"]
