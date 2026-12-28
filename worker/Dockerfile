# Node runs the TypeScript sources directly and there are no runtime dependencies,
# so there is nothing to build or install.
FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
USER node
# Node is started directly, not through npm, so it receives SIGTERM.
CMD ["node", "src/main.ts"]
