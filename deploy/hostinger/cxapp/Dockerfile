FROM node:26.13.1-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm install --global npm@12.2.3 && npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --chown=node:node server.mjs email-template.mjs ./
USER node
CMD ["node", "server.mjs"]
