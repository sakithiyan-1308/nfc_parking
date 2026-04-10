// ═══════════════════════════════════════════════════════════
// 🅿️ NFC SMART PARKING GATE — ESP32 FIRMWARE
// ═══════════════════════════════════════════════════════════
//
// Required Libraries (install via Arduino Library Manager):
//   1. MFRC522 by GithubCommunity   (v1.4.10+)
//   2. ESP32Servo by Kevin Harrington (v0.13.0+)
//   3. ArduinoJson by Benoit Blanchon (v6.21+)
//   4. WiFi, HTTPClient, SPI — built into ESP32 core
//
// Board: ESP32 Dev Module
// Upload Speed: 115200
// ═══════════════════════════════════════════════════════════

#include <WiFi.h>
#include <HTTPClient.h>
#include <SPI.h>
#include <MFRC522.h>
#include <ESP32Servo.h>
#include <ArduinoJson.h>

// ─── CONFIGURATION (EDIT THESE) ─────────────────────────
const char* WIFI_SSID       = "Redmi Note 9 Pro";
const char* WIFI_PASSWORD   = "1234567890";
const char* SERVER_URL      = "http://192.168.103.84:3000/api/gate";
const char* GATE_API_SECRET = "f2ec7efeb2299fa498498a8a1be928f4";
const char* GATE_ID         = "GATE_A";

// ─── PIN DEFINITIONS ────────────────────────────────────
#define RC522_SS_PIN    5
#define RC522_RST_PIN   27
#define SERVO_PIN       12
#define GREEN_LED_PIN   2
#define RED_LED_PIN     4
#define BUZZER_PIN      15

// ─── GATE SETTINGS ──────────────────────────────────────
#define SERVO_OPEN      90    // degrees — gate open
#define SERVO_CLOSED    0     // degrees — gate closed
#define GATE_OPEN_TIME  5000  // ms to keep gate open
#define CARD_COOLDOWN   3000  // ms between reads (prevent doubles)
#define WIFI_TIMEOUT    20000 // ms to wait for WiFi
#define HTTP_TIMEOUT    10000 // ms to wait for server response

// ─── OBJECTS ────────────────────────────────────────────
MFRC522 rfid(RC522_SS_PIN, RC522_RST_PIN);
Servo   gateServo;

// ─── STATE ──────────────────────────────────────────────
unsigned long lastCardTime  = 0;
String        lastCardUID   = "";
bool          wifiConnected = false;

// ═══════════════════════════════════════════════════════════
//  SETUP
// ═══════════════════════════════════════════════════════════
void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n========================================");
  Serial.println("  🅿️  SMART PARKING GATE — BOOTING");
  Serial.println("========================================\n");

  // Initialize GPIO
  pinMode(GREEN_LED_PIN, OUTPUT);
  pinMode(RED_LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(GREEN_LED_PIN, LOW);
  digitalWrite(RED_LED_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  // Initialize servo — start closed
  gateServo.attach(SERVO_PIN, 500, 2400);
  gateServo.write(90); // This should make the servo move immediately on startup
  gateServo.write(SERVO_CLOSED);
  Serial.println("[OK] Servo initialized (gate closed)");

  // Initialize SPI + RFID reader
  SPI.begin();
  rfid.PCD_Init();
  delay(100);

  // Verify RFID reader is connected
  byte version = rfid.PCD_ReadRegister(MFRC522::VersionReg);
  if (version == 0x00 || version == 0xFF) {
    Serial.println("[ERROR] MFRC522 not detected! Check wiring.");
    errorFlash();
  } else {
    Serial.print("[OK] MFRC522 detected. Firmware version: 0x");
    Serial.println(version, HEX);
  }

  // Connect to WiFi
  connectWiFi();

  // Ready signal
  blinkLED(GREEN_LED_PIN, 3, 150);
  Serial.println("\n✅ SYSTEM READY — Waiting for NFC cards...\n");
}

// ═══════════════════════════════════════════════════════════
//  MAIN LOOP
// ═══════════════════════════════════════════════════════════
void loop() {
  // Ensure WiFi stays connected
  if (WiFi.status() != WL_CONNECTED) {
    wifiConnected = false;
    Serial.println("[WARN] WiFi lost. Reconnecting...");
    connectWiFi();
  }

  // Poll for NFC card
  if (!rfid.PICC_IsNewCardPresent()) return;
  if (!rfid.PICC_ReadCardSerial())   return;

  // Read card UID
  String cardUID = readCardUID();

  // Cooldown: skip if same card tapped too quickly
  if (cardUID == lastCardUID && (millis() - lastCardTime) < CARD_COOLDOWN) {
    Serial.println("[SKIP] Same card — cooldown active");
    haltCard();
    return;
  }

  lastCardUID  = cardUID;
  lastCardTime = millis();

  Serial.println("────────────────────────────────────");
  Serial.println("📱 CARD DETECTED: " + cardUID);
  Serial.println("────────────────────────────────────");

  // Quick visual feedback — card was read
  digitalWrite(GREEN_LED_PIN, HIGH);
  delay(100);
  digitalWrite(GREEN_LED_PIN, LOW);

  // Send to server and handle response
  if (wifiConnected) {
    sendToServerAndAct(cardUID);
  } else {
    Serial.println("[ERROR] Cannot send — WiFi disconnected");
    denyAccess("No WiFi connection");
  }

  haltCard();
}

// ═══════════════════════════════════════════════════════════
//  READ CARD UID AS HEX STRING
// ═══════════════════════════════════════════════════════════
String readCardUID() {
  String uid = "";
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (i > 0) uid += ":";
    if (rfid.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(rfid.uid.uidByte[i], HEX);
  }
  uid.toUpperCase();
  return uid;
}

// ═══════════════════════════════════════════════════════════
//  SEND DATA TO SERVER + ACT ON RESPONSE
// ═══════════════════════════════════════════════════════════
void sendToServerAndAct(String cardUID) {
  HTTPClient http;
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Gate-Secret", GATE_API_SECRET);
  http.addHeader("X-Gate-ID", GATE_ID);
  http.setTimeout(HTTP_TIMEOUT);

  // Build JSON payload
  StaticJsonDocument<256> requestDoc;
  requestDoc["card_uid"] = cardUID;
  requestDoc["gate_id"]  = GATE_ID;

  String payload;
  serializeJson(requestDoc, payload);
  Serial.println("📤 SENDING: " + payload);

  // Send POST request
  int httpCode = http.POST(payload);

  if (httpCode <= 0) {
    Serial.println("❌ HTTP ERROR: " + http.errorToString(httpCode));
    denyAccess("Server unreachable");
    http.end();
    return;
  }

  String response = http.getString();
  Serial.println("📥 RESPONSE (" + String(httpCode) + "): " + response);
  http.end();

  // Parse JSON response
  StaticJsonDocument<512> responseDoc;
  DeserializationError err = deserializeJson(responseDoc, response);

  if (err) {
    Serial.print("❌ JSON PARSE ERROR: ");
    Serial.println(err.c_str());
    denyAccess("Invalid response");
    return;
  }

  // Extract fields
  const char* status  = responseDoc["status"]  | "ERROR";
  const char* action  = responseDoc["action"]  | "unknown";
  const char* message = responseDoc["message"] | "";

  Serial.printf("   Status:  %s\n", status);
  Serial.printf("   Action:  %s\n", action);
  Serial.printf("   Message: %s\n", message);

  // Act based on response
  if (String(status) == "GRANTED") {
    grantAccess(action, message);
  } else {
    denyAccess(message);
  }
}

// ═══════════════════════════════════════════════════════════
//  GRANT ACCESS — OPEN GATE
// ═══════════════════════════════════════════════════════════
void grantAccess(const char* action, const char* message) {
  Serial.println("✅ ACCESS GRANTED");

  // Visual indicators
  digitalWrite(GREEN_LED_PIN, HIGH);
  digitalWrite(RED_LED_PIN, LOW);

  // Success beep
  tone(BUZZER_PIN, 1000, 150);

  // Open gate smoothly
  Serial.println("🔓 Gate OPENING...");
  for (int pos = SERVO_CLOSED; pos <= SERVO_OPEN; pos += 2) {
    gateServo.write(pos);
    delay(15);
  }
  Serial.println("🔓 Gate OPEN");

  // Keep gate open
  delay(GATE_OPEN_TIME);

  // Close gate smoothly
  Serial.println("🔒 Gate CLOSING...");
  for (int pos = SERVO_OPEN; pos >= SERVO_CLOSED; pos -= 2) {
    gateServo.write(pos);
    delay(15);
  }
  Serial.println("🔒 Gate CLOSED");

  // Turn off LED
  digitalWrite(GREEN_LED_PIN, LOW);
}

// ═══════════════════════════════════════════════════════════
//  DENY ACCESS — RED LED + BUZZER
// ═══════════════════════════════════════════════════════════
void denyAccess(const char* reason) {
  Serial.print("❌ ACCESS DENIED — ");
  Serial.println(reason);

  digitalWrite(RED_LED_PIN, HIGH);
  digitalWrite(GREEN_LED_PIN, LOW);

  // Error buzzer pattern: 3 short beeps
  for (int i = 0; i < 3; i++) {
    tone(BUZZER_PIN, 400, 200);
    delay(300);
  }

  delay(2000);
  digitalWrite(RED_LED_PIN, LOW);
}

// ═══════════════════════════════════════════════════════════
//  WIFI CONNECTION
// ═══════════════════════════════════════════════════════════
void connectWiFi() {
  Serial.print("[WiFi] Connecting to: ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long startTime = millis();
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
    if (millis() - startTime > WIFI_TIMEOUT) {
      Serial.println("\n[ERROR] WiFi connection timeout!");
      wifiConnected = false;
      return;
    }
  }

  wifiConnected = true;
  Serial.println();
  Serial.println("[OK] WiFi connected!");
  Serial.print("     IP Address: ");
  Serial.println(WiFi.localIP());
  Serial.print("     Signal (RSSI): ");
  Serial.print(WiFi.RSSI());
  Serial.println(" dBm");
}

// ═══════════════════════════════════════════════════════════
//  UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════
void blinkLED(int pin, int times, int ms) {
  for (int i = 0; i < times; i++) {
    digitalWrite(pin, HIGH);
    delay(ms);
    digitalWrite(pin, LOW);
    delay(ms);
  }
}

void errorFlash() {
  while (true) {
    digitalWrite(RED_LED_PIN, HIGH);
    delay(200);
    digitalWrite(RED_LED_PIN, LOW);
    delay(200);
  }
}

void haltCard() {
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}