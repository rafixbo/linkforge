FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
ENV NODE_ENV=production PORT=4322 LINKFORGE_DATA=/data/linkforge.json
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]
EXPOSE 4322
USER node
CMD ["node", "src/server.js"]
