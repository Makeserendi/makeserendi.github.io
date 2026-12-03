CREATE ROLE api_user LOGIN;               -- Lambda 가 쓰는 역할: 표 권한 없음, 함수만
INSERT INTO product VALUES ('coffee', '커피 교환권', 5000, true), ('dept', '백화점 상품권', 80000, true);
INSERT INTO member_wallet VALUES (1, 'general'), (1, 'publish'), (2, 'general');
SELECT applied FROM earn_points(1, 'general', 20000, 'seed-1');
SELECT applied FROM earn_points(1, 'general', 20000, 'seed-1');
SELECT applied FROM earn_points(1, 'publish', 3000, 'seed-1p');
SELECT applied FROM earn_points(2, 'general', 9000, 'seed-2');
