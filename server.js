const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs-extra');
const multer = require('multer');
const Ajv = require('ajv');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3005;


app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Multer configuration for file uploads
const upload = multer({
    dest: 'uploads/',
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/json' || file.originalname.endsWith('.json')) {
            cb(null, true);
        } else {
            cb(new Error('Only JSON files are allowed'), false);
        }
    }
});

// JSON Schema for validation
const carSchema = {
    type: "object",
    properties: {
        car: {
            type: "object",
            properties: {
                id: { type: "string" },
                brand: { type: "string", minLength: 1 },
                model: { type: "string", minLength: 1 },
                generation: { type: "string" },
                version: { type: "string" },
                year: { type: ["string", "number"], minimum: 1950, maximum: 2030 },
                engine: {
                    type: "object",
                    properties: {
                        code: { type: "string" },
                        type: { type: "string", enum: ["gasoline", "diesel", "hybrid", "electric", ""] },
                        cylinders: { type: ["string", "number"] },
                        displacement_cc: { type: ["string", "number"] },
                        horsepower_hp: { type: ["string", "number"] },
                        timing_system: { type: "string", enum: ["belt", "chain", ""] },
                        aspiration: { type: "string", enum: ["naturally_aspirated", "turbo", "compressor", ""] },
                        notes: { type: "string" }
                    },
                    additionalProperties: false
                },
                transmission: {
                    type: "object",
                    properties: {
                        type: { type: "string", enum: ["manual", "automatic", "cvt", "semi_automatic", ""] },
                        gears: { type: ["string", "number"] },
                        drive_type: { type: "string", enum: ["fwd", "rwd", "awd", "4wd", ""] },
                        notes: { type: "string" }
                    },
                    additionalProperties: false
                },
                body: {
                    type: "object",
                    properties: {
                        type: { type: "string", enum: ["sedan", "hatchback", "wagon", "suv", "coupe", "convertible", ""] },
                        doors: { type: ["string", "number"] },
                        seats: { type: ["string", "number"] },
                        sunroof: { type: "string", enum: ["none", "manual", "electric", "panoramic", ""] },
                        color_options: { type: "array", items: { type: "string" } },
                        notes: { type: "string" }
                    },
                    additionalProperties: false
                },
                general_faults: { type: "array", items: { $ref: "#/definitions/fault" } },
                engine_faults: { type: "array", items: { $ref: "#/definitions/faultWithParts" } },
                transmission_faults: { type: "array", items: { $ref: "#/definitions/faultWithParts" } },
                brake_faults: { type: "array", items: { $ref: "#/definitions/faultWithParts" } },
                suspension_faults: { type: "array", items: { $ref: "#/definitions/faultWithParts" } },
                cabin_faults: { type: "array", items: { $ref: "#/definitions/faultWithParts" } },
                electronics_faults: { type: "array", items: { $ref: "#/definitions/faultWithPartsAndCodes" } },
                body_faults: { type: "array", items: { $ref: "#/definitions/faultWithParts" } },
                maintenance_schedule: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            id: { type: "string" },
                            task: { type: "string", minLength: 1 },
                            interval_km: { type: ["string", "number"] },
                            interval_time: { type: "string" },
                            notes: { type: "string" }
                        },
                        required: ["task"],
                        additionalProperties: false
                    }
                },
                metadata: {
                    type: "object",
                    properties: {
                        created_by: { type: "string" },
                        created_at: { type: "string" },
                        updated_by: { type: "string" },
                        updated_at: { type: "string" }
                    },
                    additionalProperties: false
                }
            },
            required: ["brand", "model", "year"],
            additionalProperties: false
        }
    },
    required: ["car"],
    additionalProperties: false,
    definitions: {
        fault: {
            type: "object",
            properties: {
                id: { type: "string" },
                name: { type: "string", minLength: 1 },
                symptoms: { type: "array", items: { type: "string" } },
                causes: { type: "array", items: { type: "string" } },
                diagnostic_steps: { type: "array", items: { type: "string" } },
                severity: { type: "string", enum: ["low", "medium", "high", "critical", ""] },
                probability: { type: "string", enum: ["very_low", "low", "medium", "high", "very_high", ""] },
                repair_solution: { type: "string" },
                repair_difficulty: { type: "string", enum: ["easy", "medium", "hard", "expert", ""] },
                repair_cost: { type: ["string", "number"] },
                repair_time: { type: ["string", "number"] },
                notes: { type: "string" }
            },
            additionalProperties: false
        },
        faultWithParts: {
            allOf: [
                { $ref: "#/definitions/fault" },
                {
                    type: "object",
                    properties: {
                        related_parts: { type: "array", items: { type: "string" } }
                    }
                }
            ]
        },
        faultWithPartsAndCodes: {
            allOf: [
                { $ref: "#/definitions/faultWithParts" },
                {
                    type: "object",
                    properties: {
                        diagnostic_codes: { type: "array", items: { type: "string" } }
                    }
                }
            ]
        }
    }
};

// Initialize AJV
const ajv = new Ajv({
    allErrors: true,
    allowUnionTypes: true,
    strict: false
});
const validate = ajv.compile(carSchema);

// Ensure data directory exists
const DATA_DIR = path.join(__dirname, 'data');
const INDEX_FILE = path.join(DATA_DIR, 'index.json');

fs.ensureDirSync(DATA_DIR);

// Helper functions
const generateId = () => {
    return crypto.randomBytes(8).toString('hex');
};

const loadIndex = async () => {
    try {
        if (await fs.pathExists(INDEX_FILE)) {
            return await fs.readJson(INDEX_FILE);
        }
        return [];
    } catch (error) {
        console.error('Error loading index:', error);
        return [];
    }
};

const saveIndex = async (index) => {
    try {
        const tempFile = INDEX_FILE + '.tmp';
        await fs.writeJson(tempFile, index, { spaces: 2 });
        await fs.move(tempFile, INDEX_FILE, { overwrite: true });
        return true;
    } catch (error) {
        console.error('Error saving index:', error);
        return false;
    }
};

const loadCar = async (id) => {
    try {
        const carFile = path.join(DATA_DIR, `${id}.json`);
        if (await fs.pathExists(carFile)) {
            return await fs.readJson(carFile);
        }
        return null;
    } catch (error) {
        console.error(`Error loading car ${id}:`, error);
        return null;
    }
};

const saveCar = async (id, carData) => {
    try {
        const carFile = path.join(DATA_DIR, `${id}.json`);
        const tempFile = carFile + '.tmp';

        // Atomic write: write to temp file then move
        await fs.writeJson(tempFile, carData, { spaces: 2 });
        await fs.move(tempFile, carFile, { overwrite: true });

        return true;
    } catch (error) {
        console.error(`Error saving car ${id}:`, error);
        return false;
    }
};

const updateIndex = async (carData) => {
    const index = await loadIndex();
    const carId = carData.car.id;

    // Find existing entry or create new one
    let entry = index.find(item => item.id === carId);

    if (!entry) {
        entry = {
            id: carId,
            created_at: new Date().toISOString()
        };
        index.push(entry);
    }

    // Update entry
    entry.brand = carData.car.brand;
    entry.model = carData.car.model;
    entry.year = carData.car.year;
    entry.updated_at = new Date().toISOString();

    await saveIndex(index);
    return entry;
};

const formatValidationErrors = (errors) => {
    return errors.map(error => ({
        field: error.instancePath || error.schemaPath,
        message: error.message,
        value: error.data
    }));
};

// Logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('Error:', error);

    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'File too large. Maximum size is 10MB.'
            });
        }
    }

    if (error.message === 'Only JSON files are allowed') {
        return res.status(400).json({
            success: false,
            error: 'Only JSON files are allowed.'
        });
    }

    res.status(500).json({
        success: false,
        error: 'Internal server error'
    });
});

// Routes

// GET /cars - Get all cars
app.get('/api/cars', async (req, res) => {
    try {
        const index = await loadIndex();
        res.json({
            success: true,
            cars: index
        });
    } catch (error) {
        console.error('Error getting cars:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to retrieve cars'
        });
    }
});

// GET /cars/:id - Get specific car
app.get('/api/cars/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const carData = await loadCar(id);

        if (!carData) {
            return res.status(404).json({
                success: false,
                error: 'Car not found'
            });
        }

        res.json({
            success: true,
            data: carData
        });
    } catch (error) {
        console.error(`Error getting car ${req.params.id}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to retrieve car'
        });
    }
});

// POST /cars - Create new car
app.post('/api/cars', async (req, res) => {
    try {
        const carData = req.body;

        // Generate ID if not provided
        if (!carData.car.id) {
            carData.car.id = generateId();
        }

        // Add/update timestamps
        const now = new Date().toISOString();
        if (!carData.car.metadata) {
            carData.car.metadata = {};
        }
        if (!carData.car.metadata.created_at) {
            carData.car.metadata.created_at = now;
        }
        carData.car.metadata.updated_at = now;

        // Validate data
        const isValid = validate(carData);
        if (!isValid) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: formatValidationErrors(validate.errors)
            });
        }

        // Save car data
        const saveSuccess = await saveCar(carData.car.id, carData);
        if (!saveSuccess) {
            return res.status(500).json({
                success: false,
                error: 'Failed to save car data'
            });
        }

        // Update index
        await updateIndex(carData);

        res.json({
            success: true,
            id: carData.car.id,
            message: 'Car saved successfully'
        });

    } catch (error) {
        console.error('Error creating car:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to create car'
        });
    }
});

// PUT /cars/:id - Update existing car
app.put('/api/cars/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const carData = req.body;

        // Ensure ID matches
        carData.car.id = id;

        // Update timestamp
        if (!carData.car.metadata) {
            carData.car.metadata = {};
        }
        carData.car.metadata.updated_at = new Date().toISOString();

        // Validate data
        const isValid = validate(carData);
        if (!isValid) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: formatValidationErrors(validate.errors)
            });
        }

        // Check if car exists
        const existingCar = await loadCar(id);
        if (!existingCar) {
            return res.status(404).json({
                success: false,
                error: 'Car not found'
            });
        }

        // Preserve created_at timestamp
        if (existingCar.car.metadata && existingCar.car.metadata.created_at) {
            carData.car.metadata.created_at = existingCar.car.metadata.created_at;
        }

        // Save updated car data
        const saveSuccess = await saveCar(id, carData);
        if (!saveSuccess) {
            return res.status(500).json({
                success: false,
                error: 'Failed to update car data'
            });
        }

        // Update index
        await updateIndex(carData);

        res.json({
            success: true,
            message: 'Car updated successfully'
        });

    } catch (error) {
        console.error(`Error updating car ${req.params.id}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to update car'
        });
    }
});

// DELETE /cars/:id - Delete car
app.delete('/api/cars/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // Check if car exists
        const carFile = path.join(DATA_DIR, `${id}.json`);
        if (!await fs.pathExists(carFile)) {
            return res.status(404).json({
                success: false,
                error: 'Car not found'
            });
        }

        // Remove car file
        await fs.remove(carFile);

        // Remove from index
        const index = await loadIndex();
        const updatedIndex = index.filter(item => item.id !== id);
        await saveIndex(updatedIndex);

        res.json({
            success: true,
            message: 'Car deleted successfully'
        });

    } catch (error) {
        console.error(`Error deleting car ${req.params.id}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete car'
        });
    }
});

// POST /upload-json - Upload and process JSON file
app.post('/api/upload-json', upload.single('jsonFile'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No file uploaded'
            });
        }

        // Read uploaded file
        const fileContent = await fs.readFile(req.file.path, 'utf8');
        const jsonData = JSON.parse(fileContent);

        // Clean up uploaded file
        await fs.remove(req.file.path);

        // Process as if it's a new car creation
        let carData;
        if (jsonData.car) {
            carData = jsonData;
        } else {
            carData = { car: jsonData };
        }

        // Generate ID if not provided
        if (!carData.car.id) {
            carData.car.id = generateId();
        }

        // Add/update timestamps
        const now = new Date().toISOString();
        if (!carData.car.metadata) {
            carData.car.metadata = {};
        }
        if (!carData.car.metadata.created_at) {
            carData.car.metadata.created_at = now;
        }
        carData.car.metadata.updated_at = now;

        // Validate data
        const isValid = validate(carData);
        if (!isValid) {
            return res.status(400).json({
                success: false,
                error: 'Invalid JSON structure',
                details: formatValidationErrors(validate.errors)
            });
        }

        // Save car data
        const saveSuccess = await saveCar(carData.car.id, carData);
        if (!saveSuccess) {
            return res.status(500).json({
                success: false,
                error: 'Failed to save uploaded data'
            });
        }

        // Update index
        await updateIndex(carData);

        res.json({
            success: true,
            id: carData.car.id,
            message: 'JSON file uploaded and processed successfully',
            data: carData
        });

    } catch (error) {
        // Clean up uploaded file on error
        if (req.file) {
            try {
                await fs.remove(req.file.path);
            } catch (cleanupError) {
                console.error('Error cleaning up uploaded file:', cleanupError);
            }
        }

        console.error('Error processing upload:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to process uploaded file: ' + error.message
        });
    }
});

// GET /export/:id - Export car data as downloadable JSON
app.get('/api/export/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const carData = await loadCar(id);

        if (!carData) {
            return res.status(404).json({
                success: false,
                error: 'Car not found'
            });
        }

        // Set headers for file download
        const filename = `${carData.car.brand || 'car'}_${carData.car.model || 'data'}_${id}.json`;
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

        res.send(JSON.stringify(carData, null, 2));

    } catch (error) {
        console.error(`Error exporting car ${req.params.id}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to export car data'
        });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'Server is running',
        timestamp: new Date().toISOString()
    });
});

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`Car Diagnostic System server is running on port ${PORT}`);
    console.log(`Frontend: http://localhost:${PORT}`);
    console.log(`API: http://localhost:${PORT}/api`);
    console.log(`Data directory: ${DATA_DIR}`);
});