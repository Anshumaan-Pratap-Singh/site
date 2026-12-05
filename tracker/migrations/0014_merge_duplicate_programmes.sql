-- Merge duplicate programmes found on 5 Dec 2026 (same programme listed by several sources).
-- The duplicate's observations and history move to the kept programme; its id stays a legacy key so saved statuses still match.
UPDATE observation SET opportunity='evidence:legacy-tracker:7364d9521988d636', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:s9c3k1k9w9'))) WHERE opportunity='evidence:trackr:s9c3k1k9w9';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:7364d9521988d636' WHERE opportunity='evidence:trackr:s9c3k1k9w9';
DELETE FROM opportunity WHERE id='evidence:trackr:s9c3k1k9w9' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:s9c3k1k9w9');
UPDATE observation SET opportunity='greenhouse:veritiongroupllcinternships:5260610007', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:axuzqzfnhg'))) WHERE opportunity='evidence:trackr:axuzqzfnhg';
UPDATE opportunity_history SET opportunity='greenhouse:veritiongroupllcinternships:5260610007' WHERE opportunity='evidence:trackr:axuzqzfnhg';
DELETE FROM opportunity WHERE id='evidence:trackr:axuzqzfnhg' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:axuzqzfnhg');
UPDATE observation SET opportunity='evidence:legacy-tracker:afcecc985ff1e47c', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:hu647l11hv'))) WHERE opportunity='evidence:trackr:hu647l11hv';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:afcecc985ff1e47c' WHERE opportunity='evidence:trackr:hu647l11hv';
DELETE FROM opportunity WHERE id='evidence:trackr:hu647l11hv' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:hu647l11hv');
UPDATE observation SET opportunity='evidence:legacy-tracker:4baf3c972e0bc9d7', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:fhjymdzi8w'))) WHERE opportunity='evidence:trackr:fhjymdzi8w';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:4baf3c972e0bc9d7' WHERE opportunity='evidence:trackr:fhjymdzi8w';
DELETE FROM opportunity WHERE id='evidence:trackr:fhjymdzi8w' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:fhjymdzi8w');
UPDATE observation SET opportunity='evidence:legacy-tracker:dc914bd3605c6bbe', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:1z0xxvhzcv'))) WHERE opportunity='evidence:trackr:1z0xxvhzcv';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:dc914bd3605c6bbe' WHERE opportunity='evidence:trackr:1z0xxvhzcv';
DELETE FROM opportunity WHERE id='evidence:trackr:1z0xxvhzcv' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:1z0xxvhzcv');
UPDATE observation SET opportunity='evidence:legacy-tracker:f4cbe1b2fe4e7be5', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:oyfo0g3zug'))) WHERE opportunity='evidence:trackr:oyfo0g3zug';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:f4cbe1b2fe4e7be5' WHERE opportunity='evidence:trackr:oyfo0g3zug';
DELETE FROM opportunity WHERE id='evidence:trackr:oyfo0g3zug' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:oyfo0g3zug');
UPDATE observation SET opportunity='evidence:legacy-tracker:bef035cb4274b113', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:dlmdvdl1hi'))) WHERE opportunity='evidence:trackr:dlmdvdl1hi';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:bef035cb4274b113' WHERE opportunity='evidence:trackr:dlmdvdl1hi';
DELETE FROM opportunity WHERE id='evidence:trackr:dlmdvdl1hi' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:dlmdvdl1hi');
UPDATE observation SET opportunity='evidence:legacy-tracker:57f5369d72726bc1', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:hjv32e8dau'))) WHERE opportunity='evidence:trackr:hjv32e8dau';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:57f5369d72726bc1' WHERE opportunity='evidence:trackr:hjv32e8dau';
DELETE FROM opportunity WHERE id='evidence:trackr:hjv32e8dau' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:hjv32e8dau');
UPDATE observation SET opportunity='evidence:legacy-tracker:9cc9e5e0bd2bd012', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:aem9hjuzib'))) WHERE opportunity='evidence:trackr:aem9hjuzib';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:9cc9e5e0bd2bd012' WHERE opportunity='evidence:trackr:aem9hjuzib';
DELETE FROM opportunity WHERE id='evidence:trackr:aem9hjuzib' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:aem9hjuzib');
UPDATE observation SET opportunity='evidence:legacy-tracker:e517cb7c7b124ae2', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:xad7q8cjqa'))) WHERE opportunity='evidence:trackr:xad7q8cjqa';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:e517cb7c7b124ae2' WHERE opportunity='evidence:trackr:xad7q8cjqa';
DELETE FROM opportunity WHERE id='evidence:trackr:xad7q8cjqa' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:xad7q8cjqa');
UPDATE observation SET opportunity='evidence:legacy-tracker:383e05f338d16b67', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:ergfokxpj2'))) WHERE opportunity='evidence:trackr:ergfokxpj2';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:383e05f338d16b67' WHERE opportunity='evidence:trackr:ergfokxpj2';
DELETE FROM opportunity WHERE id='evidence:trackr:ergfokxpj2' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:ergfokxpj2');
UPDATE observation SET opportunity='evidence:legacy-tracker:8c68be27e830feae', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:wr1o2al27d'))) WHERE opportunity='evidence:trackr:wr1o2al27d';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:8c68be27e830feae' WHERE opportunity='evidence:trackr:wr1o2al27d';
DELETE FROM opportunity WHERE id='evidence:trackr:wr1o2al27d' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:wr1o2al27d');
UPDATE observation SET opportunity='evidence:legacy-tracker:258cc4769966dc47', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:rd3onmzp20'))) WHERE opportunity='evidence:trackr:rd3onmzp20';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:258cc4769966dc47' WHERE opportunity='evidence:trackr:rd3onmzp20';
DELETE FROM opportunity WHERE id='evidence:trackr:rd3onmzp20' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:rd3onmzp20');
UPDATE observation SET opportunity='evidence:legacy-tracker:b184d96c24f29528', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:vj02b0ggc6'))) WHERE opportunity='evidence:trackr:vj02b0ggc6';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:b184d96c24f29528' WHERE opportunity='evidence:trackr:vj02b0ggc6';
DELETE FROM opportunity WHERE id='evidence:trackr:vj02b0ggc6' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:vj02b0ggc6');
UPDATE observation SET opportunity='evidence:legacy-tracker:a28c912700b8ec82', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:da9vcxm822'))) WHERE opportunity='evidence:trackr:da9vcxm822';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:a28c912700b8ec82' WHERE opportunity='evidence:trackr:da9vcxm822';
DELETE FROM opportunity WHERE id='evidence:trackr:da9vcxm822' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:da9vcxm822');
UPDATE observation SET opportunity='evidence:legacy-tracker:2d9ca8b95379f22c', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:9k018mi06l'))) WHERE opportunity='evidence:trackr:9k018mi06l';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:2d9ca8b95379f22c' WHERE opportunity='evidence:trackr:9k018mi06l';
DELETE FROM opportunity WHERE id='evidence:trackr:9k018mi06l' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:9k018mi06l');
UPDATE observation SET opportunity='evidence:legacy-tracker:c3a63ee37f9defb2', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:7hcdw0f751'))) WHERE opportunity='evidence:trackr:7hcdw0f751';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:c3a63ee37f9defb2' WHERE opportunity='evidence:trackr:7hcdw0f751';
DELETE FROM opportunity WHERE id='evidence:trackr:7hcdw0f751' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:7hcdw0f751');
UPDATE observation SET opportunity='evidence:legacy-tracker:7a9e27facab50bec', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:bwo0sfbc68'))) WHERE opportunity='evidence:trackr:bwo0sfbc68';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:7a9e27facab50bec' WHERE opportunity='evidence:trackr:bwo0sfbc68';
DELETE FROM opportunity WHERE id='evidence:trackr:bwo0sfbc68' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:bwo0sfbc68');
UPDATE observation SET opportunity='evidence:legacy-tracker:002155ad07e71db0', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:qlvk04173j'))) WHERE opportunity='evidence:trackr:qlvk04173j';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:002155ad07e71db0' WHERE opportunity='evidence:trackr:qlvk04173j';
DELETE FROM opportunity WHERE id='evidence:trackr:qlvk04173j' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:qlvk04173j');
UPDATE observation SET opportunity='evidence:legacy-tracker:f96eef0a2534a2b3', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:iumphbd6bl'))) WHERE opportunity='evidence:trackr:iumphbd6bl';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:f96eef0a2534a2b3' WHERE opportunity='evidence:trackr:iumphbd6bl';
DELETE FROM opportunity WHERE id='evidence:trackr:iumphbd6bl' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:iumphbd6bl');
UPDATE observation SET opportunity='evidence:legacy-tracker:c948bdc521c1f889', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:hxbifu24pu'))) WHERE opportunity='evidence:trackr:hxbifu24pu';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:c948bdc521c1f889' WHERE opportunity='evidence:trackr:hxbifu24pu';
DELETE FROM opportunity WHERE id='evidence:trackr:hxbifu24pu' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:hxbifu24pu');
UPDATE observation SET opportunity='evidence:legacy-tracker:a69d5a914c2234db', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:qtdo9uqi9e'))) WHERE opportunity='evidence:trackr:qtdo9uqi9e';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:a69d5a914c2234db' WHERE opportunity='evidence:trackr:qtdo9uqi9e';
DELETE FROM opportunity WHERE id='evidence:trackr:qtdo9uqi9e' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:qtdo9uqi9e');
UPDATE observation SET opportunity='evidence:legacy-tracker:de780ef28fd37e75', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:qspuuoficw'))) WHERE opportunity='evidence:trackr:qspuuoficw';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:de780ef28fd37e75' WHERE opportunity='evidence:trackr:qspuuoficw';
DELETE FROM opportunity WHERE id='evidence:trackr:qspuuoficw' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:qspuuoficw');
UPDATE observation SET opportunity='evidence:legacy-tracker:66d815df6e3d734d', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:p5ry62gg69'))) WHERE opportunity='evidence:trackr:p5ry62gg69';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:66d815df6e3d734d' WHERE opportunity='evidence:trackr:p5ry62gg69';
DELETE FROM opportunity WHERE id='evidence:trackr:p5ry62gg69' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:p5ry62gg69');
UPDATE observation SET opportunity='evidence:legacy-tracker:a5d285fef483543d', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:wjpek44jr1'))) WHERE opportunity='evidence:trackr:wjpek44jr1';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:a5d285fef483543d' WHERE opportunity='evidence:trackr:wjpek44jr1';
DELETE FROM opportunity WHERE id='evidence:trackr:wjpek44jr1' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:wjpek44jr1');
UPDATE observation SET opportunity='evidence:legacy-tracker:2971e8b6034e5bbb', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:mrj7k0ivdd'))) WHERE opportunity='evidence:trackr:mrj7k0ivdd';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:2971e8b6034e5bbb' WHERE opportunity='evidence:trackr:mrj7k0ivdd';
DELETE FROM opportunity WHERE id='evidence:trackr:mrj7k0ivdd' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:mrj7k0ivdd');
UPDATE observation SET opportunity='evidence:legacy-tracker:d4de545acd695cb0', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:ftem3o41zb'))) WHERE opportunity='evidence:trackr:ftem3o41zb';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:d4de545acd695cb0' WHERE opportunity='evidence:trackr:ftem3o41zb';
DELETE FROM opportunity WHERE id='evidence:trackr:ftem3o41zb' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:ftem3o41zb');
UPDATE observation SET opportunity='evidence:legacy-tracker:c84667ac5b784d1a', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:k5bi599khv'))) WHERE opportunity='evidence:trackr:k5bi599khv';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:c84667ac5b784d1a' WHERE opportunity='evidence:trackr:k5bi599khv';
DELETE FROM opportunity WHERE id='evidence:trackr:k5bi599khv' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:k5bi599khv');
UPDATE observation SET opportunity='evidence:legacy-tracker:a44a671df38dc901', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:fiopvw973y'))) WHERE opportunity='evidence:trackr:fiopvw973y';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:a44a671df38dc901' WHERE opportunity='evidence:trackr:fiopvw973y';
DELETE FROM opportunity WHERE id='evidence:trackr:fiopvw973y' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:fiopvw973y');
UPDATE observation SET opportunity='evidence:legacy-tracker:01cf580237247341', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:74et96nfyb'))) WHERE opportunity='evidence:trackr:74et96nfyb';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:01cf580237247341' WHERE opportunity='evidence:trackr:74et96nfyb';
DELETE FROM opportunity WHERE id='evidence:trackr:74et96nfyb' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:74et96nfyb');
UPDATE observation SET opportunity='evidence:legacy-tracker:1ac61437ceea6ced', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:n7rgnjtq94'))) WHERE opportunity='evidence:trackr:n7rgnjtq94';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:1ac61437ceea6ced' WHERE opportunity='evidence:trackr:n7rgnjtq94';
DELETE FROM opportunity WHERE id='evidence:trackr:n7rgnjtq94' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:n7rgnjtq94');
UPDATE observation SET opportunity='evidence:legacy-tracker:37f3a91c7716e9bc', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:exvak3czfl'))) WHERE opportunity='evidence:trackr:exvak3czfl';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:37f3a91c7716e9bc' WHERE opportunity='evidence:trackr:exvak3czfl';
DELETE FROM opportunity WHERE id='evidence:trackr:exvak3czfl' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:exvak3czfl');
UPDATE observation SET opportunity='evidence:legacy-tracker:cd5baaa27d1751e6', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:obqddd0qpj'))) WHERE opportunity='evidence:trackr:obqddd0qpj';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:cd5baaa27d1751e6' WHERE opportunity='evidence:trackr:obqddd0qpj';
DELETE FROM opportunity WHERE id='evidence:trackr:obqddd0qpj' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:obqddd0qpj');
UPDATE observation SET opportunity='evidence:legacy-tracker:a5396b6f21549136', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:lbrom5xar1'))) WHERE opportunity='evidence:trackr:lbrom5xar1';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:a5396b6f21549136' WHERE opportunity='evidence:trackr:lbrom5xar1';
DELETE FROM opportunity WHERE id='evidence:trackr:lbrom5xar1' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:lbrom5xar1');
UPDATE observation SET opportunity='evidence:legacy-tracker:ab68d0a1ffb6db5a', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:225glw758z'))) WHERE opportunity='evidence:trackr:225glw758z';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:ab68d0a1ffb6db5a' WHERE opportunity='evidence:trackr:225glw758z';
DELETE FROM opportunity WHERE id='evidence:trackr:225glw758z' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:225glw758z');
UPDATE observation SET opportunity='greenhouse:imc:4939846101', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:gbignl0m21'))) WHERE opportunity='evidence:trackr:gbignl0m21';
UPDATE opportunity_history SET opportunity='greenhouse:imc:4939846101' WHERE opportunity='evidence:trackr:gbignl0m21';
DELETE FROM opportunity WHERE id='evidence:trackr:gbignl0m21' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:gbignl0m21');
UPDATE observation SET opportunity='evidence:legacy-tracker:cba15ce94faa6d0b', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:puey98sh56'))) WHERE opportunity='evidence:trackr:puey98sh56';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:cba15ce94faa6d0b' WHERE opportunity='evidence:trackr:puey98sh56';
DELETE FROM opportunity WHERE id='evidence:trackr:puey98sh56' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:puey98sh56');
UPDATE observation SET opportunity='evidence:legacy-tracker:b73bcecf0849c0db', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:gsis0vcbcc'))) WHERE opportunity='evidence:trackr:gsis0vcbcc';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:b73bcecf0849c0db' WHERE opportunity='evidence:trackr:gsis0vcbcc';
DELETE FROM opportunity WHERE id='evidence:trackr:gsis0vcbcc' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:gsis0vcbcc');
UPDATE observation SET opportunity='evidence:legacy-tracker:2a570f53995fa82b', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:jmud9hszig'))) WHERE opportunity='evidence:trackr:jmud9hszig';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:2a570f53995fa82b' WHERE opportunity='evidence:trackr:jmud9hszig';
DELETE FROM opportunity WHERE id='evidence:trackr:jmud9hszig' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:jmud9hszig');
UPDATE observation SET opportunity='evidence:legacy-tracker:e23b7dba5a45dab9', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:v9zvqe2c2u'))) WHERE opportunity='evidence:trackr:v9zvqe2c2u';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:e23b7dba5a45dab9' WHERE opportunity='evidence:trackr:v9zvqe2c2u';
DELETE FROM opportunity WHERE id='evidence:trackr:v9zvqe2c2u' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:v9zvqe2c2u');
UPDATE observation SET opportunity='evidence:legacy-tracker:ecd3f559c55f2fe5', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:jgbgdkn8pv'))) WHERE opportunity='evidence:trackr:jgbgdkn8pv';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:ecd3f559c55f2fe5' WHERE opportunity='evidence:trackr:jgbgdkn8pv';
DELETE FROM opportunity WHERE id='evidence:trackr:jgbgdkn8pv' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:jgbgdkn8pv');
UPDATE observation SET opportunity='evidence:legacy-tracker:5a5fe73f7441f480', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:kbrgyn6z80'))) WHERE opportunity='evidence:trackr:kbrgyn6z80';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:5a5fe73f7441f480' WHERE opportunity='evidence:trackr:kbrgyn6z80';
DELETE FROM opportunity WHERE id='evidence:trackr:kbrgyn6z80' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:kbrgyn6z80');
UPDATE observation SET opportunity='evidence:legacy-tracker:e8134bbf6b7b9578', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:gc3t7cws1y'))) WHERE opportunity='evidence:trackr:gc3t7cws1y';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:e8134bbf6b7b9578' WHERE opportunity='evidence:trackr:gc3t7cws1y';
DELETE FROM opportunity WHERE id='evidence:trackr:gc3t7cws1y' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:gc3t7cws1y');
UPDATE observation SET opportunity='evidence:legacy-tracker:d2b3fed05e4d725c', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:fkzf25st95'))) WHERE opportunity='evidence:trackr:fkzf25st95';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:d2b3fed05e4d725c' WHERE opportunity='evidence:trackr:fkzf25st95';
DELETE FROM opportunity WHERE id='evidence:trackr:fkzf25st95' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:fkzf25st95');
UPDATE observation SET opportunity='evidence:legacy-tracker:319676d6b9fc3532', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:e3m7xup793'))) WHERE opportunity='evidence:trackr:e3m7xup793';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:319676d6b9fc3532' WHERE opportunity='evidence:trackr:e3m7xup793';
DELETE FROM opportunity WHERE id='evidence:trackr:e3m7xup793' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:e3m7xup793');
UPDATE observation SET opportunity='deshaw-london-insight-2027', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:bs46tqc01y'))) WHERE opportunity='evidence:trackr:bs46tqc01y';
UPDATE opportunity_history SET opportunity='deshaw-london-insight-2027' WHERE opportunity='evidence:trackr:bs46tqc01y';
DELETE FROM opportunity WHERE id='evidence:trackr:bs46tqc01y' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:bs46tqc01y');
UPDATE observation SET opportunity='evidence:legacy-tracker:ede0469b58f18e34', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:hd6u6iysh4'))) WHERE opportunity='evidence:trackr:hd6u6iysh4';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:ede0469b58f18e34' WHERE opportunity='evidence:trackr:hd6u6iysh4';
DELETE FROM opportunity WHERE id='evidence:trackr:hd6u6iysh4' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:hd6u6iysh4');
UPDATE observation SET opportunity='evidence:legacy-tracker:362742284dda06b1', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:nwsjlkokf1'))) WHERE opportunity='evidence:trackr:nwsjlkokf1';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:362742284dda06b1' WHERE opportunity='evidence:trackr:nwsjlkokf1';
DELETE FROM opportunity WHERE id='evidence:trackr:nwsjlkokf1' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:nwsjlkokf1');
UPDATE observation SET opportunity='evidence:legacy-tracker:2e44b9bcd613f3c8', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:m5e2q8xt9n'))) WHERE opportunity='evidence:trackr:m5e2q8xt9n';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:2e44b9bcd613f3c8' WHERE opportunity='evidence:trackr:m5e2q8xt9n';
DELETE FROM opportunity WHERE id='evidence:trackr:m5e2q8xt9n' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:m5e2q8xt9n');
UPDATE observation SET opportunity='evidence:legacy-tracker:2b21e7fa98766fd8', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:qkcvypi1yz'))) WHERE opportunity='evidence:trackr:qkcvypi1yz';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:2b21e7fa98766fd8' WHERE opportunity='evidence:trackr:qkcvypi1yz';
DELETE FROM opportunity WHERE id='evidence:trackr:qkcvypi1yz' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:qkcvypi1yz');
UPDATE observation SET opportunity='evidence:legacy-tracker:a206fe8bcfe3508c', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:ywd6qq727f'))) WHERE opportunity='evidence:trackr:ywd6qq727f';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:a206fe8bcfe3508c' WHERE opportunity='evidence:trackr:ywd6qq727f';
DELETE FROM opportunity WHERE id='evidence:trackr:ywd6qq727f' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:ywd6qq727f');
UPDATE observation SET opportunity='evidence:trackr:k13jvij0u7', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:r3m482qusd'))) WHERE opportunity='evidence:trackr:r3m482qusd';
UPDATE opportunity_history SET opportunity='evidence:trackr:k13jvij0u7' WHERE opportunity='evidence:trackr:r3m482qusd';
DELETE FROM opportunity WHERE id='evidence:trackr:r3m482qusd' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:r3m482qusd');
UPDATE observation SET opportunity='evidence:legacy-tracker:e34da319e7e9f289', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:u6u7g8623u'))) WHERE opportunity='evidence:trackr:u6u7g8623u';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:e34da319e7e9f289' WHERE opportunity='evidence:trackr:u6u7g8623u';
DELETE FROM opportunity WHERE id='evidence:trackr:u6u7g8623u' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:u6u7g8623u');
UPDATE observation SET opportunity='evidence:legacy-tracker:4aa739d677e7ffe3', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:ciol52e7i6'))) WHERE opportunity='evidence:trackr:ciol52e7i6';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:4aa739d677e7ffe3' WHERE opportunity='evidence:trackr:ciol52e7i6';
DELETE FROM opportunity WHERE id='evidence:trackr:ciol52e7i6' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:ciol52e7i6');
UPDATE observation SET opportunity='evidence:blackrock-emea:12223', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:r797g7a68k'))) WHERE opportunity='evidence:trackr:r797g7a68k';
UPDATE opportunity_history SET opportunity='evidence:blackrock-emea:12223' WHERE opportunity='evidence:trackr:r797g7a68k';
DELETE FROM opportunity WHERE id='evidence:trackr:r797g7a68k' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:r797g7a68k');
UPDATE observation SET opportunity='evidence:legacy-tracker:18efec56b3743f4a', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:mpxqrjyhrp'))) WHERE opportunity='evidence:trackr:mpxqrjyhrp';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:18efec56b3743f4a' WHERE opportunity='evidence:trackr:mpxqrjyhrp';
DELETE FROM opportunity WHERE id='evidence:trackr:mpxqrjyhrp' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:mpxqrjyhrp');
UPDATE observation SET opportunity='evidence:legacy-tracker:8f549c43f98574f6', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:j9bml0081h'))) WHERE opportunity='evidence:trackr:j9bml0081h';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:8f549c43f98574f6' WHERE opportunity='evidence:trackr:j9bml0081h';
DELETE FROM opportunity WHERE id='evidence:trackr:j9bml0081h' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:j9bml0081h');
UPDATE observation SET opportunity='evidence:legacy-tracker:7791586b85927bac', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:ruduif38s1'))) WHERE opportunity='evidence:trackr:ruduif38s1';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:7791586b85927bac' WHERE opportunity='evidence:trackr:ruduif38s1';
DELETE FROM opportunity WHERE id='evidence:trackr:ruduif38s1' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:ruduif38s1');
UPDATE observation SET opportunity='evidence:legacy-tracker:0b109ee22aee639e', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:dfcxxoskv1'))) WHERE opportunity='evidence:trackr:dfcxxoskv1';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:0b109ee22aee639e' WHERE opportunity='evidence:trackr:dfcxxoskv1';
DELETE FROM opportunity WHERE id='evidence:trackr:dfcxxoskv1' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:dfcxxoskv1');
UPDATE observation SET opportunity='greenhouse:eqtpartners:5019561101', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:yt95ur089k'))) WHERE opportunity='evidence:trackr:yt95ur089k';
UPDATE opportunity_history SET opportunity='greenhouse:eqtpartners:5019561101' WHERE opportunity='evidence:trackr:yt95ur089k';
DELETE FROM opportunity WHERE id='evidence:trackr:yt95ur089k' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:yt95ur089k');
UPDATE observation SET opportunity='greenhouse:chicagotradingcampus:4716930005', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:legacy-tracker:59727aff7b3f3b7c'))) WHERE opportunity='evidence:legacy-tracker:59727aff7b3f3b7c';
UPDATE opportunity_history SET opportunity='greenhouse:chicagotradingcampus:4716930005' WHERE opportunity='evidence:legacy-tracker:59727aff7b3f3b7c';
DELETE FROM opportunity WHERE id='evidence:legacy-tracker:59727aff7b3f3b7c' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:legacy-tracker:59727aff7b3f3b7c');
UPDATE observation SET opportunity='evidence:legacy-tracker:62ceb4fc53e2a2c9', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:llcta31b4d'))) WHERE opportunity='evidence:trackr:llcta31b4d';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:62ceb4fc53e2a2c9' WHERE opportunity='evidence:trackr:llcta31b4d';
DELETE FROM opportunity WHERE id='evidence:trackr:llcta31b4d' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:llcta31b4d');
UPDATE observation SET opportunity='evidence:legacy-tracker:8c07915769f73c5b', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:lqf7umgi4m'))) WHERE opportunity='evidence:trackr:lqf7umgi4m';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:8c07915769f73c5b' WHERE opportunity='evidence:trackr:lqf7umgi4m';
DELETE FROM opportunity WHERE id='evidence:trackr:lqf7umgi4m' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:lqf7umgi4m');
UPDATE observation SET opportunity='evidence:legacy-tracker:23646d6faefe6de0', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:cui3ntc1zz'))) WHERE opportunity='evidence:trackr:cui3ntc1zz';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:23646d6faefe6de0' WHERE opportunity='evidence:trackr:cui3ntc1zz';
DELETE FROM opportunity WHERE id='evidence:trackr:cui3ntc1zz' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:cui3ntc1zz');
UPDATE observation SET opportunity='evidence:trackr:zobpz6my5d', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:248wrwzguu'))) WHERE opportunity='evidence:trackr:248wrwzguu';
UPDATE opportunity_history SET opportunity='evidence:trackr:zobpz6my5d' WHERE opportunity='evidence:trackr:248wrwzguu';
DELETE FROM opportunity WHERE id='evidence:trackr:248wrwzguu' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:248wrwzguu');
-- Where a researched 28 Nov row and a 4 Dec Trackr row now share a programme, show the newer Trackr data.
UPDATE observation SET priority=95 WHERE source='evidence:trackr' AND priority<95
  AND opportunity IN (SELECT opportunity FROM observation WHERE source='evidence:legacy-tracker');
