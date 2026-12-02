-- Employer posting identifies New York and Norwalk, Connecticut, and accepts applications.
-- Retain the older broader entry and its application status because its London scope differs.
INSERT INTO opportunity(id, firm, created_at)
VALUES ('greenhouse:grahamcapitalmanagement:4721074005','graham-capital-management',1796169600000);

INSERT INTO observation(source, external, opportunity, priority, url, payload, state, seen_at, next_link)
VALUES ('greenhouse:grahamcapitalmanagement','4721074005','greenhouse:grahamcapitalmanagement:4721074005',100,
  'https://job-boards.greenhouse.io/grahamcapitalmanagement/jobs/4721074005',
  '{"prog":"2027 Graham Capital Summer Internship – CT / NYC","kind":"Summer","loc":["New York, United States","Norwalk, Connecticut, United States"],"opens":null,"closes":null,"deadlineKind":"unknown","eligibility":"Undergraduate or postgraduate candidate. Two years of undergraduate study completed by the start date and a minimum 3.5 GPA."}',
  'open',1796169600000,1796169600000);
