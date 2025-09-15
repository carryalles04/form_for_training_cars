class CarDiagnosticApp {

    constructor() {


        this.currentCarId = null;
        this.carsList = [];            
        this.filteredCarsList = [];


        this.carData = {
            car: {
                id: "",
                brand: "",
                model: "",
                generation: "",
                version: "",
                year: "",
                engine: {
                    code: "",
                    type: "",
                    cylinders: "",
                    displacement_cc: "",
                    horsepower_hp: "",
                    timing_system: "",
                    aspiration: "",  // turbo 
                    notes: ""
                },
                transmission: {
                    type: "",
                    gears: "",
                    drive_type: "",
                    notes: ""
                },
                body: {
                    type: "",
                    doors: "",
                    seats: "",
                    sunroof: "",
                    color_options: [],
                    notes: ""
                },

                general_faults: [],
                engine_faults: [],
                transmission_faults: [],
                brake_faults: [],
                suspension_faults: [],
                cabin_faults: [],
                electronics_faults: [],
                body_faults: [],
                maintenance_schedule: [],

                metadata: {
                    created_by: "",
                    created_at: "",
                    updated_by: "",
                    updated_at: ""
                }
            }
        };

        this.faultTypes = [
            { key: 'general_faults', title: 'Γενικές Βλάβες', hasRelatedParts: false, hasDiagnosticCodes: false },
            { key: 'engine_faults', title: 'Βλάβες Κινητήρα', hasRelatedParts: true, hasDiagnosticCodes: false },
            { key: 'transmission_faults', title: 'Βλάβες Κιβωτίου', hasRelatedParts: true, hasDiagnosticCodes: false },
            { key: 'brake_faults', title: 'Βλάβες Φρένων', hasRelatedParts: true, hasDiagnosticCodes: false },
            { key: 'suspension_faults', title: 'Βλάβες Συστήματος Ανάρτησης', hasRelatedParts: true, hasDiagnosticCodes: false },
            { key: 'cabin_faults', title: 'Βλάβες Καμπίνας', hasRelatedParts: true, hasDiagnosticCodes: false },
            { key: 'electronics_faults', title: 'Ηλεκτρονικές Βλάβες', hasRelatedParts: true, hasDiagnosticCodes: true },
            { key: 'body_faults', title: 'Βλάβες Αμαξώματος', hasRelatedParts: true, hasDiagnosticCodes: false }
        ];

        this.init();
    }

    init() {

        this.createFaultSections();
        this.attachEventListeners();
        this.loadCarsList();
        this.updateJsonPreview();
        this.updateTimestamps();

    }


    // gui faults
    
    createFaultSections() {

        const container = document.getElementById('faultsContainer');

        this.faultTypes.forEach(faultType => {

            const section = document.createElement('section');
            section.className = 'form-group fault-section';
            section.innerHTML = `

                <h2>${faultType.title}</h2>

                <div id="${faultType.key}Container">

                    <button type="button" class="add-btn" onclick="app.addFault('${faultType.key}', ${faultType.hasRelatedParts}, ${faultType.hasDiagnosticCodes})">
                        + Προσθήκη ${faultType.title.replace('Βλάβες ', 'Βλάβης ')}
                    </button>

                </div>

            `;
            container.appendChild(section);

        });

    }


    // event listeners 

    attachEventListeners() {
        
        // Form inputs
        const form = document.getElementById('carForm');
        form.addEventListener('input', (e) => this.handleFormInput(e));
        form.addEventListener('change', (e) => this.handleFormInput(e));

        // Buttons
        document.getElementById('newCarBtn').addEventListener('click', () => this.newCar());
        document.getElementById('loadFileBtn').addEventListener('click', () => this.loadFile());
        document.getElementById('saveBtn').addEventListener('click', () => this.saveData());
        document.getElementById('saveBottomBtn').addEventListener('click', () => this.saveData());
        document.getElementById('exportBtn').addEventListener('click', () => this.exportJson());
        document.getElementById('clearBtn').addEventListener('click', () => this.clearForm());
        document.getElementById('addMaintenanceBtn').addEventListener('click', () => this.addMaintenanceItem());

        // File input
        document.getElementById('fileInput').addEventListener('change', (e) => this.handleFileLoad(e));

        // Car search
        document.getElementById('carSearch').addEventListener('input', (e) => this.filterCars(e.target.value));
    }


    // nesting gui 
    // color ************** 
    // TODO if color = black && overheat 

    handleFormInput(e) {

        const target = e.target;
        const name = target.name;
        const value = target.value;

        if (name) {
            if (name === 'car.body.color_options') {

                // colors array 
                // maybe will be deleted 
                // just in case a car in black and gets overheated by sun

                const colors = value.split(',').map(color => color.trim()).filter(color => color);
                this.setNestedProperty(this.carData, name, colors);

            } else if (name.includes('.')) {
                this.setNestedProperty(this.carData, name, value);
            }
        }

        this.updateJsonPreview();
    }


    // helper 
    setNestedProperty(obj, path, value) {

        const keys = path.split('.');
        let current = obj;

        for (let i = 0; i < keys.length - 1; i++) {

            if (!current[keys[i]]) {
                current[keys[i]] = {};
            }
            current = current[keys[i]];
        }

        current[keys[keys.length - 1]] = value;
    }

    // helper 

    getNestedProperty(obj, path) {
        return path.split('.').reduce((current, key) => current && current[key], obj);
    }


    
    addFault(faultType, hasRelatedParts = true, hasDiagnosticCodes = false) {

        const faultIndex = this.carData.car[faultType].length;

        const newFault = {
            id: "",
            name: "",
            symptoms: [],
            causes: [],
            diagnostic_steps: [],
            severity: "",
            probability: "",
            repair_solution: "",
            repair_difficulty: "",
            repair_cost: "",
            repair_time: "",
            notes: ""
        };

        if (hasRelatedParts) {
            newFault.related_parts = [];
        }

        if (hasDiagnosticCodes) {
            newFault.diagnostic_codes = [];
        }

        this.carData.car[faultType].push(newFault);
        this.renderFault(faultType, faultIndex, hasRelatedParts, hasDiagnosticCodes);
        this.updateJsonPreview();
    }


    // addfault gui + event listener

    renderFault(faultType, index, hasRelatedParts, hasDiagnosticCodes) {

        const container = document.getElementById(`${faultType}Container`);
        const addButton = container.querySelector('.add-btn');

        const faultDiv = document.createElement('div');
        faultDiv.className = 'fault-item';
        faultDiv.id = `${faultType}_${index}`;

        let relatedPartsHtml = '';

        if (hasRelatedParts) {
            relatedPartsHtml = `
                <div class="array-field">
                    <label>Σχετικά Εξαρτήματα:</label>
                    <div class="array-inputs" id="${faultType}_${index}_related_parts"></div>
                    <button type="button" class="add-array-item" onclick="app.addArrayItem('${faultType}', ${index}, 'related_parts')">+ Προσθήκη Εξαρτήματος</button>
                </div>
            `;
        }

        let diagnosticCodesHtml = '';
        if (hasDiagnosticCodes) {
            diagnosticCodesHtml = `
                <div class="array-field">
                    <label>Κωδικοί Διάγνωσης:</label>
                    <div class="array-inputs" id="${faultType}_${index}_diagnostic_codes"></div>
                    <button type="button" class="add-array-item" onclick="app.addArrayItem('${faultType}', ${index}, 'diagnostic_codes')">+ Προσθήκη Κωδικού</button>
                </div>
            `;
        }

        faultDiv.innerHTML = `
            <div class="fault-header">
                <span class="fault-number">Βλάβη #${index + 1}</span>
                <button type="button" class="remove-fault" onclick="app.removeFault('${faultType}', ${index})">Διαγραφή</button>
            </div>
            <div class="field-row">
                <div class="field">
                    <label>ID Βλάβης:</label>
                    <input type="text" name="${faultType}[${index}].id" placeholder="π.χ. ENGINE_001">
                    <small>Μοναδικός κωδικός βλάβης</small>
                </div>
                <div class="field">
                    <label>Όνομα Βλάβης:</label>
                    <input type="text" name="${faultType}[${index}].name" placeholder="π.χ. Υπερθέρμανση κινητήρα" required>
                    <small>Περιγραφικό όνομα της βλάβης</small>
                </div>
            </div>
            <div class="array-field">
                <label>Συμπτώματα:</label>
                <div class="array-inputs" id="${faultType}_${index}_symptoms"></div>
                <button type="button" class="add-array-item" onclick="app.addArrayItem('${faultType}', ${index}, 'symptoms')">+ Προσθήκη Συμπτώματος</button>
            </div>
            <div class="array-field">
                <label>Αίτια:</label>
                <div class="array-inputs" id="${faultType}_${index}_causes"></div>
                <button type="button" class="add-array-item" onclick="app.addArrayItem('${faultType}', ${index}, 'causes')">+ Προσθήκη Αιτίας</button>
            </div>
            <div class="array-field">
                <label>Βήματα Διάγνωσης:</label>
                <div class="array-inputs" id="${faultType}_${index}_diagnostic_steps"></div>
                <button type="button" class="add-array-item" onclick="app.addArrayItem('${faultType}', ${index}, 'diagnostic_steps')">+ Προσθήκη Βήματος</button>
            </div>
            ${relatedPartsHtml}
            ${diagnosticCodesHtml}
            <div class="field-row">
                <div class="field">
                    <label>Σοβαρότητα:</label>
                    <select name="${faultType}[${index}].severity">
                        <option value="">Επιλέξτε...</option>
                        <option value="low">Χαμηλή</option>
                        <option value="medium">Μέτρια</option>
                        <option value="high">Υψηλή</option>
                        <option value="critical">Κρίσιμη</option>
                    </select>
                    <small>Επίπεδο σοβαρότητας της βλάβης</small>
                </div>
                <div class="field">
                    <label>Πιθανότητα:</label>
                    <select name="${faultType}[${index}].probability">
                        <option value="">Επιλέξτε...</option>
                        <option value="very_low">Πολύ χαμηλή</option>
                        <option value="low">Χαμηλή</option>
                        <option value="medium">Μέτρια</option>
                        <option value="high">Υψηλή</option>
                        <option value="very_high">Πολύ υψηλή</option>
                    </select>
                    <small>Πιθανότητα εμφάνισης</small>
                </div>
            </div>
            <div class="field">
                <label>Λύση Επισκευής:</label>
                <textarea name="${faultType}[${index}].repair_solution" placeholder="Περιγράψτε τη λύση επισκευής"></textarea>
                <small>Λεπτομερής περιγραφή της επισκευής</small>
            </div>
            <div class="field-row">
                <div class="field">
                    <label>Δυσκολία Επισκευής:</label>
                    <select name="${faultType}[${index}].repair_difficulty">
                        <option value="">Επιλέξτε...</option>
                        <option value="easy">Εύκολη</option>
                        <option value="medium">Μέτρια</option>
                        <option value="hard">Δύσκολη</option>
                        <option value="expert">Απαιτεί ειδικό</option>
                    </select>
                    <small>Επίπεδο δυσκολίας επισκευής</small>
                </div>
                <div class="field">
                    <label>Κόστος Επισκευής (€):</label>
                    <input type="number" name="${faultType}[${index}].repair_cost" placeholder="π.χ. 150" min="0">
                    <small>Εκτιμώμενο κόστος σε ευρώ</small>
                </div>
            </div>
            <div class="field-row">
                <div class="field">
                    <label>Χρόνος Επισκευής (ώρες):</label>
                    <input type="number" name="${faultType}[${index}].repair_time" placeholder="π.χ. 2.5" min="0" step="0.1">
                    <small>Εκτιμώμενος χρόνος σε ώρες</small>
                </div>
            </div>
            <div class="field">
                <label>Σημειώσεις:</label>
                <textarea name="${faultType}[${index}].notes" placeholder="Πρόσθετες σημειώσεις"></textarea>
                <small>Τυχόν επιπλέον πληροφορίες</small>
            </div>
        `;

        container.insertBefore(faultDiv, addButton);
        this.attachFaultEventListeners(faultType, index);
    }


    // fuault editing :*
    attachFaultEventListeners(faultType, index) {

        const faultDiv = document.getElementById(`${faultType}_${index}`);
        const inputs = faultDiv.querySelectorAll('input, select, textarea');

        inputs.forEach(input => {

            input.addEventListener('input', (e) => this.handleFaultInput(e, faultType, index));
            input.addEventListener('change', (e) => this.handleFaultInput(e, faultType, index));

        });
    }

    // helper 
    handleFaultInput(e, faultType, index) {

        const target = e.target;
        const name = target.name;
        const value = target.value;

        if (name) {
            const fieldName = name.split('].')[1];

            if (fieldName) {
                this.carData.car[faultType][index][fieldName] = value;
                this.updateJsonPreview();
            }
        }

    }


    // syptom cause steps parts codes + evemt listener
    addArrayItem(faultType, faultIndex, arrayType) {

        const container = document.getElementById(`${faultType}_${faultIndex}_${arrayType}`);
        const itemIndex = container.children.length;

        const inputGroup = document.createElement('div');
        inputGroup.className = 'array-input-group';

        inputGroup.innerHTML = `
            <input type="text" placeholder="Προσθέστε ${this.getArrayTypeName(arrayType)}"
                   data-fault-type="${faultType}"
                   data-fault-index="${faultIndex}"
                   data-array-type="${arrayType}"
                   data-item-index="${itemIndex}">
            <button type="button" class="remove-array-item" onclick="app.removeArrayItem(this, '${faultType}', ${faultIndex}, '${arrayType}', ${itemIndex})">×</button>
        `;

        container.appendChild(inputGroup);

        const input = inputGroup.querySelector('input');
        input.addEventListener('input', (e) => this.handleArrayInput(e));

        // initialize array if it doesnt exist
        // !!!!!!!!!! 
        if (!this.carData.car[faultType][faultIndex][arrayType]) {
            this.carData.car[faultType][faultIndex][arrayType] = [];
        }
        this.carData.car[faultType][faultIndex][arrayType].push('');

        this.updateJsonPreview();
    }

    removeArrayItem(button, faultType, faultIndex, arrayType, itemIndex) {

        const inputGroup = button.parentElement;
        inputGroup.remove();

        // remove from data
        this.carData.car[faultType][faultIndex][arrayType].splice(itemIndex, 1);

        // update remaining data 
        const container = document.getElementById(`${faultType}_${faultIndex}_${arrayType}`); // 
        const inputs = container.querySelectorAll('input');

        inputs.forEach((input, index) => {

            input.setAttribute('data-item-index', index);
            const removeBtn = input.nextElementSibling;
            removeBtn.setAttribute('onclick', `app.removeArrayItem(this, '${faultType}', ${faultIndex}, '${arrayType}', ${index})`);

        });

        this.updateJsonPreview();

    }

    // helper
    handleArrayInput(e) {

        const input = e.target;
        const faultType = input.getAttribute('data-fault-type');
        const faultIndex = parseInt(input.getAttribute('data-fault-index'));
        const arrayType = input.getAttribute('data-array-type');
        const itemIndex = parseInt(input.getAttribute('data-item-index'));

        if (!this.carData.car[faultType][faultIndex][arrayType]) {
            this.carData.car[faultType][faultIndex][arrayType] = [];
        }

        this.carData.car[faultType][faultIndex][arrayType][itemIndex] = input.value;
        this.updateJsonPreview();
    }


    //en to gr 

    getArrayTypeName(arrayType) {
        const names = {
            'symptoms': 'σύμπτωμα',
            'causes': 'αιτία',
            'diagnostic_steps': 'βήμα διάγνωσης',
            'related_parts': 'εξάρτημα',
            'diagnostic_codes': 'κωδικό διάγνωσης'
        };
        return names[arrayType] || 'στοιχείο';
    }


    removeFault(faultType, index) {
        if (confirm('Είστε σίγουροι ότι θέλετε να διαγράψετε αυτή τη βλάβη;')) {
            
            
            const faultElement = document.getElementById(`${faultType}_${index}`);
            faultElement.remove();

            
            this.carData.car[faultType].splice(index, 1);

            // rebuild !!!!! 
            this.rebuildFaultSection(faultType);
            this.updateJsonPreview();
        }
    }

    // !!! rebuild !!!
    rebuildFaultSection(faultType) {

        const container = document.getElementById(`${faultType}Container`);
        const addButton = container.querySelector('.add-btn');

        // remove all fault items
        const faultItems = container.querySelectorAll('.fault-item');
        faultItems.forEach(item => item.remove());

        // find fault type info
        const faultTypeInfo = this.faultTypes.find(ft => ft.key === faultType);

        // rerender all faults
        this.carData.car[faultType].forEach((fault, index) => {

            this.renderFault(faultType, index, faultTypeInfo.hasRelatedParts, faultTypeInfo.hasDiagnosticCodes);

            // refill !!!!!!!!! sos
            // sos
            this.populateFaultData(faultType, index, fault);

        });
    }

    // refill data
    populateFaultData(faultType, index, faultData) {

        const faultDiv = document.getElementById(`${faultType}_${index}`);

        // arrays
        Object.keys(faultData).forEach(key => {
            if (Array.isArray(faultData[key])) {

                // Handle arrays
                faultData[key].forEach((item, itemIndex) => {
                    this.addArrayItem(faultType, index, key);
                    const container = document.getElementById(`${faultType}_${index}_${key}`);
                    const input = container.children[itemIndex].querySelector('input');
                    input.value = item;

                });
            } else { // not arrrays 
               
                const input = faultDiv.querySelector(`[name="${faultType}[${index}].${key}"]`);
                if (input) {
                    input.value = faultData[key];
                }
            }
        });
    }

    addMaintenanceItem() {

        const index = this.carData.car.maintenance_schedule.length;

        const newMaintenance = {
            id: "",
            task: "",
            interval_km: "",
            interval_time: "",
            notes: ""
        };

        this.carData.car.maintenance_schedule.push(newMaintenance);
        this.renderMaintenanceItem(index);
        this.updateJsonPreview();

    }

    // gui + event listener
    renderMaintenanceItem(index) {

        const container = document.getElementById('maintenanceContainer');
        const addButton = container.querySelector('#addMaintenanceBtn');

        const maintenanceDiv = document.createElement('div');
        maintenanceDiv.className = 'maintenance-item';
        maintenanceDiv.id = `maintenance_${index}`;

        maintenanceDiv.innerHTML = `
            <div class="maintenance-header">
                <span class="fault-number">Συντήρηση #${index + 1}</span>
                <button type="button" class="remove-fault" onclick="app.removeMaintenance(${index})">Διαγραφή</button>
            </div>
            <div class="field-row">
                <div class="field">
                    <label>ID Συντήρησης:</label>
                    <input type="text" name="maintenance[${index}].id" placeholder="π.χ. MAINT_001">
                    <small>Μοναδικός κωδικός συντήρησης</small>
                </div>
                <div class="field">
                    <label>Εργασία:</label>
                    <input type="text" name="maintenance[${index}].task" placeholder="π.χ. Αλλαγή λαδιών" required>
                    <small>Περιγραφή εργασίας συντήρησης</small>
                </div>
            </div>
            <div class="field-row">
                <div class="field">
                    <label>Διάστημα (χλμ):</label>
                    <input type="number" name="maintenance[${index}].interval_km" placeholder="π.χ. 10000" min="0">
                    <small>Διάστημα σε χιλιόμετρα</small>
                </div>
                <div class="field">
                    <label>Διάστημα (χρόνος):</label>
                    <input type="text" name="maintenance[${index}].interval_time" placeholder="π.χ. 12 μήνες">
                    <small>Διάστημα σε χρόνο</small>
                </div>
            </div>
            <div class="field">
                <label>Σημειώσεις:</label>
                <textarea name="maintenance[${index}].notes" placeholder="Πρόσθετες σημειώσεις"></textarea>
            </div>
        `;

        container.insertBefore(maintenanceDiv, addButton);

        //event listeners
        const inputs = maintenanceDiv.querySelectorAll('input, textarea');
        inputs.forEach(input => {
            input.addEventListener('input', (e) => this.handleMaintenanceInput(e, index));
        });

    }

    // helper 
    handleMaintenanceInput(e, index) {

        const target = e.target;
        const fieldName = target.name.split('].')[1];

        if (fieldName) {

            this.carData.car.maintenance_schedule[index][fieldName] = target.value;
            this.updateJsonPreview();

        }

    }

    removeMaintenance(index) {

        if (confirm('Είστε σίγουροι ότι θέλετε να διαγράψετε αυτή την εργασία συντήρησης;')) {

            document.getElementById(`maintenance_${index}`).remove();
            this.carData.car.maintenance_schedule.splice(index, 1);
            // sos 
            // rebuild
            this.rebuildMaintenanceSection();
            this.updateJsonPreview();
        }
    }

    rebuildMaintenanceSection() {

        const container = document.getElementById('maintenanceContainer');
        const addButton = container.querySelector('#addMaintenanceBtn');

        // remove
        const maintenanceItems = container.querySelectorAll('.maintenance-item');
        maintenanceItems.forEach(item => item.remove());

        // render
        this.carData.car.maintenance_schedule.forEach((maintenance, index) => {
            this.renderMaintenanceItem(index);

            // refill
            const maintenanceDiv = document.getElementById(`maintenance_${index}`);
            Object.keys(maintenance).forEach(key => {
                const input = maintenanceDiv.querySelector(`[name="maintenance[${index}].${key}"]`);
                if (input) {
                    input.value = maintenance[key];
                }

            });
        });

    }




    updateJsonPreview() {
        const preview = document.getElementById('jsonPreview');
        try {
            preview.textContent = JSON.stringify(this.carData, null, 2);
        } catch (error) {
            preview.textContent = 'Error: Invalid JSON structure';
        }
    }

    // 
    updateTimestamps() {

        const now = new Date().toISOString();
        this.carData.car.metadata.updated_at = now;

        if (!this.carData.car.metadata.created_at) {
            this.carData.car.metadata.created_at = now;
        }

        this.updateJsonPreview();
    }




    // file managment

    loadFile() {
        document.getElementById('fileInput').click();
    }

    handleFileLoad(e) {

        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();

        reader.onload = (event) => {
            try {
                const jsonData = JSON.parse(event.target.result);
                this.populateForm(jsonData);
                alert('Το αρχείο φορτώθηκε επιτυχώς!');
            } catch (error) {
                alert('Σφάλμα κατά τη φόρτωση του αρχείου: ' + error.message);
            }
        };

        reader.readAsText(file);
    }



    exportJson() {

        this.updateTimestamps();

        const dataStr = JSON.stringify(this.carData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });

        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);

        const filename = this.carData.car.brand && this.carData.car.model
            ? `${this.carData.car.brand}_${this.carData.car.model}.json`
            : 'car_data.json';

        link.download = filename;
        document.body.appendChild(link);

        link.click();
        document.body.removeChild(link);
    }



    clearForm() {

        if (confirm('Είστε σίγουροι ότι θέλετε να καθαρίσετε όλη τη φόρμα;')) {
            // Reset data
            this.carData = {

                car: {
                    id: "",
                    brand: "",
                    model: "",
                    generation: "",
                    year: "",
                    engine: {
                        code: "", type: "", cylinders: "", displacement_cc: "",
                        horsepower_hp: "", timing_system: "", aspiration: "", notes: ""
                    },
                    transmission: { type: "", gears: "", drive_type: "", notes: "" },
                    body: { type: "", doors: "", seats: "", sunroof: "", color_options: [], notes: "" },
                    general_faults: [], engine_faults: [], transmission_faults: [],
                    brake_faults: [], suspension_faults: [], cabin_faults: [],
                    electronics_faults: [], body_faults: [], maintenance_schedule: [],
                    metadata: { created_by: "", created_at: "", updated_by: "", updated_at: "" }
                }

            };

            
            document.getElementById('carForm').reset();

            
            this.faultTypes.forEach(faultType => {
                const container = document.getElementById(`${faultType.key}Container`);
                const faultItems = container.querySelectorAll('.fault-item');
                faultItems.forEach(item => item.remove());
            });

           
            const maintenanceContainer = document.getElementById('maintenanceContainer');
            const maintenanceItems = maintenanceContainer.querySelectorAll('.maintenance-item');
            maintenanceItems.forEach(item => item.remove());

            this.updateJsonPreview();
        }
    }


    // "boolen"

    // TODO - fast fix
    validateForm() {

        const requiredFields = ['car.brand', 'car.model', 'car.year'];
        let isValid = true;

        
        document.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
        document.querySelectorAll('.error-message').forEach(el => el.remove());

        requiredFields.forEach(fieldName => {

            const input = document.querySelector(`[name="${fieldName}"]`);

            if (input) {

                const value = this.getNestedProperty(this.carData, fieldName);

                if (!value || value.toString().trim() === '') {
                    input.classList.add('error'); // sos 

                    const errorMsg = document.createElement('div');
                    errorMsg.className = 'error-message';
                    errorMsg.textContent = 'Αυτό το πεδίο είναι υποχρεωτικό';
                    input.parentNode.appendChild(errorMsg);

                    isValid = false;
                }
            }

        });

        return isValid;
    }






    // car list

    async loadCarsList() {

        try {
            const response = await fetch('/api/cars');
            const data = await response.json();

            if (data.success) {

                this.carsList = data.cars;
                this.filteredCarsList = [...this.carsList];
                this.renderCarsList();
                this.updateCarsStats(); // added

            } else {
                console.error('Failed to load cars list:', data.error);
                this.showNoCarsMessage();
            }
        } catch (error) {
            console.error('Error loading cars list:', error);
            this.showNoCarsMessage();
        }

    }

    // gui
    renderCarsList() {

        const container = document.getElementById('carsList');

        if (this.filteredCarsList.length === 0) {
            container.innerHTML = '<div class="no-cars">Δεν βρέθηκαν αυτοκίνητα</div>';
            return;
        }

        const carsHtml = this.filteredCarsList.map(car => `
            <div class="car-item ${car.id === this.currentCarId ? 'active' : ''}"
                 data-car-id="${car.id}"
                 onclick="app.loadCarFromList('${car.id}')">
                <div class="car-brand">${car.brand || 'Άγνωστη μάρκα'}</div>
                <div class="car-model">${car.model || 'Άγνωστο μοντέλο'} ${car.generation || ''}</div>
                <div class="car-year">${car.year || 'Άγνωστο έτος'}</div>
            </div>
        `).join('');

        container.innerHTML = carsHtml;

    }


    // TODO better handling
    updateCarsStats() {

        document.getElementById('totalCars').textContent = this.carsList.length;

        // grooup 
        const brandStats = {};
        this.carsList.forEach(car => {
            const brand = car.brand || 'Άγνωστη';
            brandStats[brand] = (brandStats[brand] || 0) + 1;
        });

       
    }

    showNoCarsMessage() {
        document.getElementById('carsList').innerHTML = '<div class="no-cars">Δεν υπάρχουν αποθηκευμένα αυτοκίνητα</div>';
        document.getElementById('totalCars').textContent = '0';
    }


    // todo  engine codes 
    filterCars(searchTerm) {

        if (!searchTerm.trim()) {

            this.filteredCarsList = [...this.carsList];

        } else {

            const term = searchTerm.toLowerCase();

            this.filteredCarsList = this.carsList.filter(car =>
                (car.brand && car.brand.toLowerCase().includes(term)) ||
                (car.model && car.model.toLowerCase().includes(term)) ||
                (car.generation && car.generation.toLowerCase().includes(term)) ||
                (car.year && car.year.toString().includes(term)) ||
                (car.id && car.id.toLowerCase().includes(term)) 
                
                
            );
        }
        this.renderCarsList();
    }


    async loadCarFromList(carId) {

        try {
            const response = await fetch(`/api/cars/${carId}`);
            const data = await response.json();

            if (data.success) {
                this.currentCarId = carId;
                this.populateForm(data.data);
                this.renderCarsList(); // update active status


                // scroll just in case
                document.querySelector('.form-section').scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            } else {
                alert('Σφάλμα κατά τη φόρτωση του αυτοκινήτου: ' + data.error);
            }
        } catch (error) {
            alert('Σφάλμα σύνδεσης: ' + error.message);
        }

    }





    // 2 ids 
    async saveData() {

        if (!this.validateForm()) {
            alert('Παρακαλώ συμπληρώστε όλα τα υποχρεωτικά πεδία.');
            return;
        }

        this.updateTimestamps();

        // check 2 ids
        const carId = this.carData.car.id;

        if (carId && carId !== this.currentCarId) {

            const existingCar = this.carsList.find(car => car.id === carId);

            if (existingCar) {
                const overwrite = confirm(`Το αυτοκίνητο με ID "${carId}" υπάρχει ήδη.\n\nΘέλετε να το αντικαταστήσετε;`);
                if (!overwrite) {
                    return;
                }

            }

        }

        try {

            const method = this.currentCarId ? 'PUT' : 'POST';
            const url = this.currentCarId ? `/api/cars/${this.currentCarId}` : '/api/cars';

            const response = await fetch(url, {

                method: method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(this.carData)
            });

            const data = await response.json();

            if (data.success) {
                alert('Τα δεδομένα αποθηκεύτηκαν επιτυχώς!');

                // update id as new
                if (!this.currentCarId && data.id) {
                    this.currentCarId = data.id;
                    this.carData.car.id = data.id;
                    document.getElementById('carId').value = data.id;
                    this.updateJsonPreview();
                }

                // refresh
                await this.loadCarsList();
            } else {

                alert('Σφάλμα κατά την αποθήκευση: ' + data.error);
                if (data.details) {
                    console.error('Validation details:', data.details);
                }

            }
        } catch (error) {
            alert('Σφάλμα σύνδεσης: ' + error.message);
        }
    }




    // all form 
    populateForm(jsonData) {

        // Clear existing data
        this.clearFormOnly();

        // Update data
        if (jsonData.car) {
            this.carData = jsonData;
            this.currentCarId = jsonData.car.id;
        } else {
            this.carData.car = jsonData;
            this.currentCarId = jsonData.id;
        }

        // Populate basic form fields
        const form = document.getElementById('carForm');
        const inputs = form.querySelectorAll('input, select, textarea');

        inputs.forEach(input => {
            if (input.name && input.name.includes('.')) {
                const value = this.getNestedProperty(this.carData, input.name);
                if (value !== undefined && value !== null) {
                    if (input.name === 'car.body.color_options' && Array.isArray(value)) {
                        input.value = value.join(', ');
                    } else {
                        input.value = value;
                    }
                }
            }
        });

        // Populate fault sections
        this.faultTypes.forEach(faultType => {
            const faults = this.carData.car[faultType.key];
            if (faults && faults.length > 0) {
                faults.forEach((fault, index) => {
                    this.addFault(faultType.key, faultType.hasRelatedParts, faultType.hasDiagnosticCodes);
                });

                // Repopulate fault data after rendering
                setTimeout(() => {
                    faults.forEach((fault, index) => {
                        this.populateFaultData(faultType.key, index, fault);
                    });
                }, 100);
            }
        });

        // Populate maintenance schedule
        const maintenanceSchedule = this.carData.car.maintenance_schedule;
        if (maintenanceSchedule && maintenanceSchedule.length > 0) {
            maintenanceSchedule.forEach((maintenance, index) => {
                this.addMaintenanceItem();

                // Populate maintenance data
                setTimeout(() => {
                    const maintenanceDiv = document.getElementById(`maintenance_${index}`);
                    Object.keys(maintenance).forEach(key => {
                        const input = maintenanceDiv.querySelector(`[name="maintenance[${index}].${key}"]`);
                        if (input) {
                            input.value = maintenance[key];
                        }
                    });
                }, 100);
            });
        }

        this.updateJsonPreview();
    }

    // helper
    clearFormOnly() {
        
        this.carData = {

            car: {
                id: "",
                brand: "",
                model: "",
                generation: "",
                version: "",
                year: "",
                engine: {
                    code: "", type: "", cylinders: "", displacement_cc: "",
                    horsepower_hp: "", timing_system: "", aspiration: "", notes: ""
                },
                transmission: { type: "", gears: "", drive_type: "", notes: "" },
                body: { type: "", doors: "", seats: "", sunroof: "", color_options: [], notes: "" },
                general_faults: [], engine_faults: [], transmission_faults: [],
                brake_faults: [], suspension_faults: [], cabin_faults: [],
                electronics_faults: [], body_faults: [], maintenance_schedule: [],
                metadata: { created_by: "", created_at: "", updated_by: "", updated_at: "" }
            }
        };

        
        document.getElementById('carForm').reset();

        
        this.faultTypes.forEach(faultType => {
            const container = document.getElementById(`${faultType.key}Container`);
            const faultItems = container.querySelectorAll('.fault-item');
            faultItems.forEach(item => item.remove());
        });

        
        const maintenanceContainer = document.getElementById('maintenanceContainer');
        const maintenanceItems = maintenanceContainer.querySelectorAll('.maintenance-item');
        maintenanceItems.forEach(item => item.remove());

        
        this.currentCarId = null;
        this.renderCarsList(); 

    }

    clearForm() {
        if (confirm('Είστε σίγουροι ότι θέλετε να καθαρίσετε όλη τη φόρμα;')) {
            this.clearFormOnly();
            this.updateJsonPreview();
        }
    }







    // new car
    newCar() {
        
        this.clearFormOnly();
        this.updateJsonPreview();

        
        document.querySelector('.form-section').scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

        
        const firstInput = document.getElementById('carId');
        if (firstInput) {
            setTimeout(() => {
                firstInput.focus();
            }, 500);
        }
    }
}

//  dom
document.addEventListener('DOMContentLoaded', () => {
    window.app = new CarDiagnosticApp();
});