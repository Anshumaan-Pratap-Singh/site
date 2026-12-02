-- Three distinct postings with live application forms on the official employer board, 2026-12-02.
INSERT INTO opportunity(id, firm, created_at) VALUES
  ('greenhouse:imc:4907430101','imc',1796169600000),
  ('greenhouse:imc:4962456101','imc',1796169600000),
  ('greenhouse:imc:4842595101','imc',1796169600000);

INSERT INTO observation(source, external, opportunity, priority, url, fingerprint, payload, state, seen_at, next_link) VALUES
  ('greenhouse:imc','4907430101','greenhouse:imc:4907430101',100,
   'https://job-boards.greenhouse.io/imc/jobs/4907430101',
   'Summer|2027|deep learning research intern summer 2027 new york|new york united states',
   '{"prog":"Deep Learning Research Intern - Summer 2027 - New York","kind":"Summer","loc":["New York, United States"],"opens":null,"closes":null,"deadlineKind":"unknown","eligibility":"Relevant undergraduate or postgraduate degree, graduation between September 2027 and July 2028. In-person start is 7 June 2027."}',
   'open',1796169600000,1796169600000),
  ('greenhouse:imc','4962456101','greenhouse:imc:4962456101',100,
   'https://job-boards.greenhouse.io/imc/jobs/4962456101',
   'Summer|2027|machine learning engineer intern summer 2027|new york united states',
   '{"prog":"Machine Learning Engineer Intern - Summer 2027","kind":"Summer","loc":["New York, United States"],"opens":null,"closes":null,"deadlineKind":"unknown","eligibility":"Computer science, engineering or a related degree, graduation between September 2027 and July 2028. Start date is 7 June 2027."}',
   'open',1796169600000,1796169600000),
  ('greenhouse:imc','4842595101','greenhouse:imc:4842595101',100,
   'https://job-boards.greenhouse.io/imc/jobs/4842595101',
   'Summer|2027|quant performance engineer intern summer 2027|chicago united states',
   '{"prog":"Quant Performance Engineer Intern - Summer 2027","kind":"Summer","loc":["Chicago, United States"],"opens":null,"closes":null,"deadlineKind":"unknown","eligibility":"Computer science, engineering or a related degree, graduation between September 2027 and July 2028. Start date is 7 June 2027."}',
   'open',1796169600000,1796169600000);
