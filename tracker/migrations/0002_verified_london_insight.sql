-- Official evidence captured on 2026-12-02 from https://campus.deshaw.com/.
-- The employer labels its January cutoff BST. Store the date and avoid asserting a time zone.
INSERT INTO opportunity(id, firm, created_at)
VALUES ('deshaw-london-insight-2027', 'deshaw', 1796169600000);

INSERT INTO observation(source, external, opportunity, priority, url, payload, state, seen_at)
VALUES ('careers:deshaw-campus', 'london-insight-2027', 'deshaw-london-insight-2027', 110,
  'https://apply.deshaw.com/programs/Adv/IP27/InsightProgram2027',
  '{"prog":"London Insight Programme 2027","kind":"Spring","loc":["London"],"opens":null,"closes":"2027-01-04","deadlineAt":1799150400000,"deadlineKind":"fixed","eligibility":"Full-time undergraduate or master’s students at a UK or European institution graduating in 2029.","programmeDate":"2027-04-08","legacyKeys":["trk:D. E. Shaw|Insight Programme (London)"]}',
  'open', 1796169600000);
