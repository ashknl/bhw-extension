from keybert import KeyBERT
import sys
import json
import spacy

nlp = spacy.load("en_core_web_sm")


doc = json.loads(sys.stdin.read())
text = doc['title'] + doc['body']
data = nlp(text)

kw_model = KeyBERT()
keywords = kw_model.extract_keywords(text,top_n=5,use_mmr=True, stop_words='english')
keywords = [item[0] for item in keywords]

# extract entities
ents = [(e.text) for e in data.ents if e.label_ not in ('CARDINAL','TIME')]

total_keywords = (keywords + ents)
total_keywords = [x.lower() for x in total_keywords]
total_keywords = list(set(total_keywords))
print(total_keywords)
sys.stdout.flush()