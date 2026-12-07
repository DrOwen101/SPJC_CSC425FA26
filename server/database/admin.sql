CREATE TABLE IF NOT EXISTS admin (
    adminCode CHAR(4) PRIMARY KEY NOT NULL CHECK (adminCode ~'^[0-9]{4}$'),
    adminName VARCHAR(100) NOT NULL CHECK (length(btrim(adminName)) > 0),                                           
    isActive BOOLEAN NOT NULL DEFAULT true,
    role VARCHAR(100) NOT NULL CHECK (length(btrim(role)) > 0);
)

INSERT INTO admin(adminCode, adminName, isActive, role) VALUES (lpad(floor(random() * 10000)::text, 4, '0'), 'Jack Cross', true, 'Department Admin'), (lpad(floor(random() * 10000)::text, 4, '0'), 'Ben Williams', true, 'Department Admin'), (lpad(floor(random() * 10000)::text, 4, '0'), 'Caleb King', true, 'System Admin'), (lpad(floor(random() * 10000)::text, 4, '0'), 'Gabe Michaels', true, 'System Admin');

-- SELECT * FROM admin;
--  admincode |   adminname   | isactive |       role                                                                        
-- -----------+---------------+----------+------------------
--  5723      | Jack Cross    | t        | Department Admin
--  2698      | Ben Williams  | t        | Department Admin
--  1487      | Caleb King    | t        | System Admin
--  5884      | Gabe Michaels | t        | System Admin