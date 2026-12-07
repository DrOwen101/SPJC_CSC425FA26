CREATE TABLE all_users AS (
    SELECT 
        CONCAT_WS(' ', firstName, lastName) AS name,
        isActive,
        role 
    FROM students

    UNION ALL

    SELECT
        instructor AS name,
        isActive,
        role
    FROM faculty

        UNION ALL

    SELECT
        adminName AS name,
        isActive,
        role
    FROM admin;
)

-- students=# SELECT * FROM all_users;
--       name      | isactive |       role                                                                                             
-- ----------------+----------+------------------
--  Avery Morgan   | t        | Student
--  Jordan Bennett | t        | Student
--  Taylor Reed    | f        | Alum
--  John Doe       | t        | Faculty
--  Jane Doe       | t        | Faculty
--  James Adams    | t        | Faculty
--  Jack Cross     | t        | Department Admin
--  Ben Williams   | t        | Department Admin
--  Caleb King     | t        | System Admin
--  Gabe Michaels  | t        | System Admin