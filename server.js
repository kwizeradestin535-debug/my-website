const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const DB_FILE = path.join(__dirname, 'database.json');
const USERS_FILE = path.join(__dirname, 'users.json');

// Helper functions to safely read/write permanent JSON data
function readData(file) {
    if (!fs.existsSync(file)) return [];
    try {
        const data = fs.readFileSync(file, 'utf8');
        return data ? JSON.parse(data) : [];
    } catch (e) { 
        return []; 
    }
}

function saveData(file, data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

// 1. Account Self-Registration Endpoint
app.post('/api/register', (req, res) => {
    const { username, password, role } = req.body;
    if (!username || !password || !role) {
        return res.json({ success: false, error: "All fields are required!" });
    }

    const users = readData(USERS_FILE);
    const userExists = users.some(u => u.username.toLowerCase() === username.toLowerCase() && u.role === role);
    
    if (userExists) {
        return res.json({ success: false, error: "This username is already taken for this role!" });
    }

    users.push({ username, password, role });
    saveData(USERS_FILE, users);
    
    console.log(`[REGISTRATION] New account created! Role: ${role} | User: ${username}`);
    res.json({ success: true });
});

// 2. Login Endpoint
app.post('/api/login', (req, res) => {
    const { username, password, role } = req.body;
    const users = readData(USERS_FILE);

    const validUser = users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.password === password && u.role === role);
    
    if (validUser) {
        res.json({ success: true, username: validUser.username });
    } else {
        res.json({ success: false, error: "Invalid username or password for this role." });
    }
});

// 3. Password Reset Endpoint 
app.post('/api/reset-password', (req, res) => {
    const { username, newPassword, role } = req.body;
    let users = readData(USERS_FILE);
    
    let userIndex = users.findIndex(u => u.username.toLowerCase() === username.toLowerCase() && u.role === role);
    
    if (userIndex !== -1) {
        users[userIndex].password = newPassword;
        saveData(USERS_FILE, users);
        console.log(`[PASSWORD RESET] Successfully updated password for ${role}: ${username}`);
        res.json({ success: true });
    } else {
        res.json({ success: false, error: "Account profile not found! Check your Username and Portal Role." });
    }
});

// 4. Citizen Submit Application Endpoint
app.post('/submit-application', (req, res) => {
    const { name, nid, phone, service, username } = req.body;
    const trackingId = `APP-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    
    const currentList = readData(DB_FILE);
    currentList.push({
        id: trackingId,
        createdBy: username || 'anonymous',
        service: service,
        name: name,
        nid: nid,
        phone: phone,
        status: "Pending",
        otp: null,
        date: new Date().toLocaleDateString()
    });
    
    saveData(DB_FILE, currentList);
    console.log(`[APPLICATION] Received from ${name} (${trackingId})`);
    res.json({ success: true, trackingId });
});

// 5. Fetch All Applications Endpoint (For Admin/Leader Panel)
app.get('/get-applications', (req, res) => {
    res.json(readData(DB_FILE));
});

// 6. Leader Approval Endpoint (Generates Secure 4-Digit OTP)
app.post('/approve-application/:id', (req, res) => {
    const targetId = req.params.id;
    let currentList = readData(DB_FILE);
    let appIndex = currentList.findIndex(a => a.id === targetId);

    if (appIndex !== -1) {
        const generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();
        currentList[appIndex].status = "Approved";
        currentList[appIndex].otp = generatedOtp;
        saveData(DB_FILE, currentList);

        console.log(`\n==================================================`);
        console.log(`[SMS SIMULATION ALERTS] To Phone: ${currentList[appIndex].phone}`);
        console.log(`"Muraho ${currentList[appIndex].name}, application ${targetId} approved! Use OTP: ${generatedOtp} to access your certificate."`);
        console.log(`==================================================\n`);

        res.json({ success: true });
    } else {
        res.status(404).json({ success: false, error: "Application tracking ID not found." });
    }
});

// 7. OTP Verification Endpoint
app.post('/verify-otp', (req, res) => {
    const { id, userOtp } = req.body;
    let currentList = readData(DB_FILE);
    let activeApp = currentList.find(a => a.id === id);

    if (activeApp && activeApp.otp === userOtp.trim()) {
        res.json({ success: true, appData: activeApp });
    } else {
        res.json({ success: false, error: "Incorrect OTP code. Verification denied." });
    }
});

app.listen(3000, () => {
    console.log("==================================================");
    console.log("  IREMBO ALL-IN-ONE PORTAL ACTIVATED ON PORT 3000 ");
    console.log("==================================================");
});