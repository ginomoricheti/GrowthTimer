-- Howard Gardner's multiple intelligences, and how each project (a skill)
-- spreads its time over them.
--
-- `intelligences` is a fixed catalogue (the app seeds it, the user does not
-- edit it). `project_intelligences` gives each project up to three of them with
-- a weight; a project's weights add up to 100. Minutes per intelligence are
-- derived from the sessions at query time (minutes * weight / 100), like the
-- other totals, so changing the weights re-computes the whole history.
CREATE TABLE intelligences (
    id INTEGER PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    color VARCHAR(7) NOT NULL
);

INSERT INTO intelligences (id, key, name, color) VALUES
    (1, 'linguistic',           'Linguistic',           '#6366F1'),
    (2, 'logical_mathematical', 'Logical-mathematical', '#3B82F6'),
    (3, 'spatial',              'Spatial',              '#06B6D4'),
    (4, 'bodily_kinesthetic',   'Bodily-kinesthetic',   '#F97316'),
    (5, 'musical',              'Musical',              '#EC4899'),
    (6, 'interpersonal',        'Interpersonal',        '#F59E0B'),
    (7, 'intrapersonal',        'Intrapersonal',        '#8B5CF6'),
    (8, 'naturalist',           'Naturalist',           '#10B981');

CREATE TABLE project_intelligences (
    id_project INTEGER NOT NULL,
    id_intelligence INTEGER NOT NULL,
    weight INTEGER NOT NULL CHECK (weight BETWEEN 1 AND 100),
    PRIMARY KEY (id_project, id_intelligence),
    FOREIGN KEY (id_project) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (id_intelligence) REFERENCES intelligences(id)
);

CREATE INDEX idx_project_intelligences_intelligence ON project_intelligences(id_intelligence);

-- What a new project of each category starts with (the user can change it).
CREATE TABLE category_intelligences (
    id_category INTEGER NOT NULL,
    id_intelligence INTEGER NOT NULL,
    weight INTEGER NOT NULL CHECK (weight BETWEEN 1 AND 100),
    PRIMARY KEY (id_category, id_intelligence),
    FOREIGN KEY (id_category) REFERENCES categories(id) ON DELETE CASCADE,
    FOREIGN KEY (id_intelligence) REFERENCES intelligences(id)
);

INSERT INTO category_intelligences (id_category, id_intelligence, weight) VALUES
    -- Personal
    (1, 7, 60), (1, 6, 20), (1, 1, 20),
    -- Work
    (2, 2, 40), (2, 1, 30), (2, 6, 30),
    -- Health
    (3, 4, 50), (3, 7, 30), (3, 8, 20),
    -- Studies
    (4, 2, 40), (4, 1, 40), (4, 7, 20),
    -- Finances
    (5, 2, 70), (5, 7, 30),
    -- Home
    (6, 3, 50), (6, 4, 30), (6, 8, 20),
    -- Creativity
    (7, 3, 50), (7, 1, 30), (7, 5, 20),
    -- Relationships
    (8, 6, 70), (8, 7, 30),
    -- Fitness
    (9, 4, 80), (9, 7, 20),
    -- Hobbies
    (10, 3, 40), (10, 4, 30), (10, 5, 30);

-- Projects that already exist start with the defaults of their category.
INSERT INTO project_intelligences (id_project, id_intelligence, weight)
    SELECT pr.id, ci.id_intelligence, ci.weight
    FROM projects pr
    JOIN category_intelligences ci ON ci.id_category = pr.id_category;
