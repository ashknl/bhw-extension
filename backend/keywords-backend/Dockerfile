FROM node:20

WORKDIR /app

COPY ./src ./src
COPY ./package.json .
RUN mkdir logs
RUN npm install
RUN npm install pm2 -g
WORKDIR /app/src/

RUN mv keywords-extractor/extract.py keywords-extractor/requirements.txt .

RUN rm -rf keywords-extractor/

RUN apt-get update -y \
    && apt-get install -y python3-virtualenv 
    
RUN virtualenv keywords-extractor
RUN cd keywords-extractor
RUN mv extract.py requirements.txt ./keywords-extractor/
RUN . keywords-extractor/bin/activate && pip install -r keywords-extractor/requirements.txt

WORKDIR /app/src/api/
CMD ["pm2-runtime","ecosystem.config.cjs"]
EXPOSE 3000