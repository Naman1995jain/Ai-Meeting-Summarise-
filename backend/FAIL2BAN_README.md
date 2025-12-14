# Fail2ban Implementation for OTP Verification

This implementation adds fail2ban security functionality to the OTP verification system. When a user fails to verify their OTP correctly 3 times, their account gets temporarily locked for 60 seconds.

## 🔧 Implementation Details

### Files Modified/Created:

1. **`app/schemas/database/user.py`**
   - Added `OTPAttempt` model to track failed attempts
   - Fields: `user_id`, `attempt_count`, `locked_until`, `created_at`, `updated_at`

2. **`app/config.py`**
   - Added fail2ban configuration settings:
     - `MAX_OTP_ATTEMPTS`: Maximum failed attempts (default: 3)
     - `OTP_LOCKOUT_DURATION_SECONDS`: Lockout duration (default: 60 seconds)

3. **`app/utils/responses.py`**
   - Added new error messages:
     - `ACCOUNT_LOCKED`: For when account is temporarily locked
     - `TOO_MANY_ATTEMPTS`: For when max attempts are reached

4. **`app/core/fail2ban_service.py`** (NEW)
   - `check_account_lockout()`: Check if account is currently locked
   - `record_failed_attempt()`: Record failed attempt and lock if needed
   - `reset_failed_attempts()`: Reset counter on successful verification
   - `get_remaining_lockout_time()`: Get remaining lockout time

5. **`app/core/auth_service.py`**
   - Modified `verify_user_otp()` to integrate fail2ban logic
   - Checks account lockout before OTP verification
   - Records failed attempts for wrong/expired/missing OTP
   - Resets attempts counter on successful verification

## 🚀 How It Works

### Normal Flow:
1. User requests OTP
2. User enters correct OTP → Success, attempts reset

### Fail2ban Flow:
1. User enters wrong OTP → Attempt count increases
2. After 3 failed attempts → Account locked for 60 seconds
3. During lockout → All OTP attempts (even correct ones) are rejected
4. After lockout expires → Attempts reset, user can try again
5. Successful verification → Attempts counter reset

## ⚙️ Configuration

You can customize the fail2ban behavior by setting environment variables:

```bash
# Maximum failed attempts before lockout (default: 3)
MAX_OTP_ATTEMPTS=3

# Lockout duration in seconds (default: 60)
OTP_LOCKOUT_DURATION_SECONDS=60
```

## 📊 Database Schema

The new `otp_attempts` table structure:

```sql
CREATE TABLE otp_attempts (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    locked_until DATETIME NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id)
);
```

## 🧪 Testing

### Manual Testing:
1. Run the backend server: `python run.py`
2. Run the test script: `python test_fail2ban.py`

### Test Scenarios:
- ✅ Normal OTP verification
- ❌ Wrong OTP (multiple attempts)
- 🔒 Account lockout after 3 failed attempts
- ⏰ Lockout expiration and reset
- 🔓 Successful verification after lockout

## 📡 API Responses

### Account Locked (HTTP 429):
```json
{
  "status": false,
  "status_code": 429,
  "message": "Account temporarily locked due to too many failed attempts. Please try again later. Try again in 45 seconds.",
  "data": {}
}
```

### Too Many Attempts (HTTP 429):
```json
{
  "status": false,
  "status_code": 429,
  "message": "Too many failed OTP attempts. Account will be locked for security.",
  "data": {}
}
```

## 🔒 Security Features

1. **Rate Limiting**: Prevents brute force attacks on OTP verification
2. **Temporary Lockout**: Reduces effectiveness of automated attacks
3. **Automatic Reset**: Legitimate users aren't permanently locked out
4. **Secure Logging**: All attempts are logged for security monitoring
5. **Database Tracking**: Persistent tracking across server restarts

## 🚧 Database Migration

To add the new table to your existing database, run:

```python
python migrate_otp_attempts.py
```

Or manually execute the SQL:

```sql
CREATE TABLE IF NOT EXISTS otp_attempts (
    id VARCHAR(36) NOT NULL PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    locked_until DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_id (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

## 📈 Monitoring

Monitor the fail2ban system by checking:
- Application logs for failed attempts
- Database `otp_attempts` table for patterns
- HTTP 429 responses in your monitoring system

## 🎯 Benefits

1. **Enhanced Security**: Protects against brute force OTP attacks
2. **User-Friendly**: Temporary lockouts don't permanently affect users
3. **Configurable**: Easy to adjust attempt limits and lockout duration
4. **Auditable**: Complete logging and database tracking
5. **Resilient**: Works across server restarts and load balancers
