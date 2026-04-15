INSERT INTO mlm_members (user_id, sponsor_id, placement_parent_id, position, join_package, status, rank)
VALUES ('1fb9731f-b9f8-4b03-be9b-dd8158914c0a', NULL, NULL, NULL, '9999', 'active', 'Admin')
ON CONFLICT DO NOTHING;