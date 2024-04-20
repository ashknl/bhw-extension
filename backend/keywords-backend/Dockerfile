FROM node:20

WORKDIR /app

COPY ./src ./src
COPY ./package.json .
RUN mkdir logs
RUN npm install
RUN npm install pm2 -g
WORKDIR /app/src/api/

CMD ["pm2-runtime","ecosystem.config.cjs"]
EXPOSE 3000