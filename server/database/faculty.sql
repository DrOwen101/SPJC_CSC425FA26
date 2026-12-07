CREATE TABLE IF NOT EXISTS students.faculty (
    instructor varchar(1000) PRIMARY KEY NOT NULL CHECK (length(btrim(instructor)) > 0), 
    courses integer[], -- Array of crns
    isActive BOOLEAN NOT NULL DEFAULT true,
    role varchar(100) NOT NULL CHECK (length(btrim(role)) > 0);
)

INSERT INTO faculty (instructor, courses, isActive, role) VALUES ('John Doe', ARRAY[1], true, 'Faculty'), ('Jane Doe', ARRAY[2], true, 'Faculty'), ('James Adams', ARRAY[3], true, 'Faculty');  