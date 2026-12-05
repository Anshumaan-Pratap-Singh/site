-- 5 Dec 2026: merge firms the aggregator snapshot added under a second name, then their duplicate programmes.
UPDATE opportunity SET firm='macquarie' WHERE firm='macquarie-group';
UPDATE source_health SET firm='macquarie' WHERE firm='macquarie-group';
UPDATE tracker_route SET firm='macquarie' WHERE firm='macquarie-group';
DELETE FROM tracker_firm_state WHERE firm='macquarie-group';
UPDATE opportunity SET firm='bdo' WHERE firm='bdo-global';
UPDATE source_health SET firm='bdo' WHERE firm='bdo-global';
UPDATE tracker_route SET firm='bdo' WHERE firm='bdo-global';
DELETE FROM tracker_firm_state WHERE firm='bdo-global';
UPDATE opportunity SET firm='millennium' WHERE firm='millennium-management';
UPDATE source_health SET firm='millennium' WHERE firm='millennium-management';
UPDATE tracker_route SET firm='millennium' WHERE firm='millennium-management';
DELETE FROM tracker_firm_state WHERE firm='millennium-management';
UPDATE opportunity SET firm='the-raine-group' WHERE firm='raine-group';
UPDATE source_health SET firm='the-raine-group' WHERE firm='raine-group';
UPDATE tracker_route SET firm='the-raine-group' WHERE firm='raine-group';
DELETE FROM tracker_firm_state WHERE firm='raine-group';
UPDATE opportunity SET firm='arch-insurance' WHERE firm='arch-insurance-international';
UPDATE source_health SET firm='arch-insurance' WHERE firm='arch-insurance-international';
UPDATE tracker_route SET firm='arch-insurance' WHERE firm='arch-insurance-international';
DELETE FROM tracker_firm_state WHERE firm='arch-insurance-international';
UPDATE opportunity SET firm='bny' WHERE firm='bny-mellon';
UPDATE source_health SET firm='bny' WHERE firm='bny-mellon';
UPDATE tracker_route SET firm='bny' WHERE firm='bny-mellon';
DELETE FROM tracker_firm_state WHERE firm='bny-mellon';
UPDATE opportunity SET firm='nera-economic-consulting' WHERE firm='nera';
UPDATE source_health SET firm='nera-economic-consulting' WHERE firm='nera';
UPDATE tracker_route SET firm='nera-economic-consulting' WHERE firm='nera';
DELETE FROM tracker_firm_state WHERE firm='nera';
UPDATE opportunity SET firm='qrt' WHERE firm='qube-rt';
UPDATE source_health SET firm='qrt' WHERE firm='qube-rt';
UPDATE tracker_route SET firm='qrt' WHERE firm='qube-rt';
DELETE FROM tracker_firm_state WHERE firm='qube-rt';
UPDATE opportunity SET firm='mako' WHERE firm='mako-trading';
UPDATE source_health SET firm='mako' WHERE firm='mako-trading';
UPDATE tracker_route SET firm='mako' WHERE firm='mako-trading';
DELETE FROM tracker_firm_state WHERE firm='mako-trading';
UPDATE opportunity SET firm='natwest' WHERE firm='natwest-markets';
UPDATE source_health SET firm='natwest' WHERE firm='natwest-markets';
UPDATE tracker_route SET firm='natwest' WHERE firm='natwest-markets';
DELETE FROM tracker_firm_state WHERE firm='natwest-markets';
UPDATE opportunity SET firm='rwe-supply-trading' WHERE firm='rwe';
UPDATE source_health SET firm='rwe-supply-trading' WHERE firm='rwe';
UPDATE tracker_route SET firm='rwe-supply-trading' WHERE firm='rwe';
DELETE FROM tracker_firm_state WHERE firm='rwe';
UPDATE observation SET opportunity='evidence:legacy-tracker:487130915f59eb13', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:tjm45wt1ka'))) WHERE opportunity='evidence:trackr:tjm45wt1ka';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:487130915f59eb13' WHERE opportunity='evidence:trackr:tjm45wt1ka';
DELETE FROM opportunity WHERE id='evidence:trackr:tjm45wt1ka' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:tjm45wt1ka');
UPDATE observation SET opportunity='evidence:legacy-tracker:053ac963746174ee', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:zoclv3wrrh'))) WHERE opportunity='evidence:trackr:zoclv3wrrh';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:053ac963746174ee' WHERE opportunity='evidence:trackr:zoclv3wrrh';
DELETE FROM opportunity WHERE id='evidence:trackr:zoclv3wrrh' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:zoclv3wrrh');
UPDATE observation SET opportunity='evidence:legacy-tracker:22a136db02c711f8', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:mg2wuyo7pv'))) WHERE opportunity='evidence:trackr:mg2wuyo7pv';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:22a136db02c711f8' WHERE opportunity='evidence:trackr:mg2wuyo7pv';
DELETE FROM opportunity WHERE id='evidence:trackr:mg2wuyo7pv' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:mg2wuyo7pv');
UPDATE observation SET opportunity='evidence:legacy-tracker:41e6a93e66ee1de4', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:cxamkqkpx8'))) WHERE opportunity='evidence:trackr:cxamkqkpx8';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:41e6a93e66ee1de4' WHERE opportunity='evidence:trackr:cxamkqkpx8';
DELETE FROM opportunity WHERE id='evidence:trackr:cxamkqkpx8' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:cxamkqkpx8');
UPDATE observation SET opportunity='evidence:legacy-tracker:091f8b0303313a8e', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:ver14sozvm'))) WHERE opportunity='evidence:trackr:ver14sozvm';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:091f8b0303313a8e' WHERE opportunity='evidence:trackr:ver14sozvm';
DELETE FROM opportunity WHERE id='evidence:trackr:ver14sozvm' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:ver14sozvm');
UPDATE observation SET opportunity='evidence:legacy-tracker:134af9aa27ad0a0b', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:med04p8tyx'))) WHERE opportunity='evidence:trackr:med04p8tyx';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:134af9aa27ad0a0b' WHERE opportunity='evidence:trackr:med04p8tyx';
DELETE FROM opportunity WHERE id='evidence:trackr:med04p8tyx' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:med04p8tyx');
UPDATE observation SET opportunity='evidence:legacy-tracker:30ac00dd381c4b3c', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:dqhzub5g4a'))) WHERE opportunity='evidence:trackr:dqhzub5g4a';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:30ac00dd381c4b3c' WHERE opportunity='evidence:trackr:dqhzub5g4a';
DELETE FROM opportunity WHERE id='evidence:trackr:dqhzub5g4a' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:dqhzub5g4a');
UPDATE observation SET opportunity='evidence:legacy-tracker:43034e0235bbc579', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:sjqwmquqea'))) WHERE opportunity='evidence:trackr:sjqwmquqea';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:43034e0235bbc579' WHERE opportunity='evidence:trackr:sjqwmquqea';
DELETE FROM opportunity WHERE id='evidence:trackr:sjqwmquqea' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:sjqwmquqea');
UPDATE observation SET opportunity='evidence:legacy-tracker:4ab87c6c8ae2ee3d', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:wcctkp084l'))) WHERE opportunity='evidence:trackr:wcctkp084l';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:4ab87c6c8ae2ee3d' WHERE opportunity='evidence:trackr:wcctkp084l';
DELETE FROM opportunity WHERE id='evidence:trackr:wcctkp084l' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:wcctkp084l');
UPDATE observation SET opportunity='evidence:legacy-tracker:330583b00e8aee36', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:d52bzj049j'))) WHERE opportunity='evidence:trackr:d52bzj049j';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:330583b00e8aee36' WHERE opportunity='evidence:trackr:d52bzj049j';
DELETE FROM opportunity WHERE id='evidence:trackr:d52bzj049j' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:d52bzj049j');
UPDATE observation SET opportunity='evidence:legacy-tracker:59de42a72cfc37ae', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:3z83ta3op8'))) WHERE opportunity='evidence:trackr:3z83ta3op8';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:59de42a72cfc37ae' WHERE opportunity='evidence:trackr:3z83ta3op8';
DELETE FROM opportunity WHERE id='evidence:trackr:3z83ta3op8' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:3z83ta3op8');
UPDATE observation SET opportunity='evidence:legacy-tracker:fd46e06d3c4b1166', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:oxhgvuijlq'))) WHERE opportunity='evidence:trackr:oxhgvuijlq';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:fd46e06d3c4b1166' WHERE opportunity='evidence:trackr:oxhgvuijlq';
DELETE FROM opportunity WHERE id='evidence:trackr:oxhgvuijlq' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:oxhgvuijlq');
UPDATE observation SET opportunity='evidence:legacy-tracker:d4c46527614415b4', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:xfyqgkgvqu'))) WHERE opportunity='evidence:trackr:xfyqgkgvqu';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:d4c46527614415b4' WHERE opportunity='evidence:trackr:xfyqgkgvqu';
DELETE FROM opportunity WHERE id='evidence:trackr:xfyqgkgvqu' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:xfyqgkgvqu');
UPDATE observation SET opportunity='evidence:legacy-tracker:15a66b53135c758d', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:x7rffdyk80'))) WHERE opportunity='evidence:trackr:x7rffdyk80';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:15a66b53135c758d' WHERE opportunity='evidence:trackr:x7rffdyk80';
DELETE FROM opportunity WHERE id='evidence:trackr:x7rffdyk80' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:x7rffdyk80');
UPDATE observation SET opportunity='evidence:legacy-tracker:3faff95fe35d03c8', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:ctm0in068j'))) WHERE opportunity='evidence:trackr:ctm0in068j';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:3faff95fe35d03c8' WHERE opportunity='evidence:trackr:ctm0in068j';
DELETE FROM opportunity WHERE id='evidence:trackr:ctm0in068j' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:ctm0in068j');
UPDATE observation SET opportunity='evidence:legacy-tracker:a195157f20319ac6', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:la4z9pe7bb'))) WHERE opportunity='evidence:trackr:la4z9pe7bb';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:a195157f20319ac6' WHERE opportunity='evidence:trackr:la4z9pe7bb';
DELETE FROM opportunity WHERE id='evidence:trackr:la4z9pe7bb' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:la4z9pe7bb');
UPDATE observation SET opportunity='evidence:legacy-tracker:3176a7e7050860e7', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:legacy-tracker:5d5baf669b41c2dd'))) WHERE opportunity='evidence:legacy-tracker:5d5baf669b41c2dd';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:3176a7e7050860e7' WHERE opportunity='evidence:legacy-tracker:5d5baf669b41c2dd';
DELETE FROM opportunity WHERE id='evidence:legacy-tracker:5d5baf669b41c2dd' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:legacy-tracker:5d5baf669b41c2dd');
UPDATE observation SET opportunity='evidence:legacy-tracker:b1e417efbdf72c5a', payload=json_set(payload,'$.legacyKeys',(SELECT json_group_array(DISTINCT value) FROM (
  SELECT value FROM json_each(COALESCE(observation.payload->'legacyKeys','[]')) UNION SELECT 'trk:id:evidence:trackr:qenvwl9xvn'))) WHERE opportunity='evidence:trackr:qenvwl9xvn';
UPDATE opportunity_history SET opportunity='evidence:legacy-tracker:b1e417efbdf72c5a' WHERE opportunity='evidence:trackr:qenvwl9xvn';
DELETE FROM opportunity WHERE id='evidence:trackr:qenvwl9xvn' AND NOT EXISTS (SELECT 1 FROM observation WHERE opportunity='evidence:trackr:qenvwl9xvn');
UPDATE observation SET priority=95 WHERE source='evidence:trackr' AND priority<95
  AND opportunity IN (SELECT opportunity FROM observation WHERE source='evidence:legacy-tracker');
