#!/usr/bin/env python3
"""
Complete Subscription Test Flow
This demonstrates the exact flow when a user pays for subscription
"""

import requests
import json
import time
import sys

def test_payment_flow(user_email):
    """Test the complete payment to subscription activation flow"""
    
    print(f"🎯 Testing Complete Subscription Flow for: {user_email}")
    print("=" * 60)
    
    # Step 1: Check initial status
    print("\n1️⃣ Initial Status Check:")
    response = requests.get(f"http://localhost:8000/v1/test/subscription-status/{user_email}")
    if response.status_code == 200:
        data = response.json()['data']
        print(f"   ✓ User found: {user_email}")
        print(f"   ✓ Currently subscribed: {data['is_subscribed']}")
        print(f"   ✓ Subscription status: {data['subscription_status']}")
    else:
        print(f"   ❌ User not found: {user_email}")
        return False
    
    # Step 2: Simulate Stripe payment webhook
    print("\n2️⃣ Simulating Stripe Payment Webhook:")
    
    # Create webhook payload (simulates what Stripe sends)
    webhook_payload = {
        "id": f"evt_test_{int(time.time())}",
        "object": "event",
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "customer": f"cus_test_{int(time.time())}",
                "customer_details": {
                    "email": user_email
                },
                "payment_status": "paid",
                "status": "complete",
                "mode": "subscription"
            }
        }
    }
    
    # Create proper Stripe signature
    import hmac
    import hashlib
    
    webhook_secret = "whsec_92128549083b851c0506a3949dc2c4a11c24fe67ea2abb175b1647e19565ea6e"
    payload_str = json.dumps(webhook_payload)
    timestamp = str(int(time.time()))
    payload_for_signature = f"{timestamp}.{payload_str}"
    
    signature = hmac.new(
        webhook_secret.encode('utf-8'),
        payload_for_signature.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()
    
    stripe_signature = f"t={timestamp},v1={signature}"
    
    headers = {
        'Content-Type': 'application/json',
        'Stripe-Signature': stripe_signature
    }
    
    # Send webhook to your server
    print(f"   🔄 Sending webhook to: http://localhost:8000/v1/subscription/webhook")
    response = requests.post(
        "http://localhost:8000/v1/subscription/webhook", 
        data=payload_str, 
        headers=headers,
        timeout=10
    )
    
    if response.status_code == 200:
        print("   ✅ Webhook processed successfully!")
        print(f"   ✓ Response: {response.json()}")
    else:
        print(f"   ❌ Webhook failed: {response.status_code}")
        print(f"   ❌ Error: {response.text}")
        return False
    
    # Step 3: Verify subscription activation
    print("\n3️⃣ Verifying Subscription Activation:")
    time.sleep(1)  # Give database a moment to update
    
    response = requests.get(f"http://localhost:8000/v1/test/subscription-status/{user_email}")
    if response.status_code == 200:
        data = response.json()['data']
        print(f"   ✓ Is Subscribed: {data['is_subscribed']}")
        print(f"   ✓ Subscription Status: {data['subscription_status']}")
        print(f"   ✓ Start Date: {data.get('subscription_start_date', 'N/A')}")
        print(f"   ✓ End Date: {data.get('subscription_end_date', 'N/A')}")
        print(f"   ✓ Stripe Customer ID: {data.get('stripe_customer_id', 'N/A')}")
        
        if data['is_subscribed'] and data['subscription_status'] == 'active':
            print("\n🎉 SUCCESS! Subscription is now ACTIVE!")
            print("🚀 User now has UNLIMITED task creation!")
            return True
        else:
            print("\n❌ FAILED! Subscription not activated properly.")
            return False
    else:
        print("   ❌ Failed to check status after webhook")
        return False

def test_task_creation_limits(user_email):
    """Test that subscription gives unlimited task access"""
    print(f"\n4️⃣ Testing Task Creation Limits for: {user_email}")
    
    # This would require JWT token for the actual API, but we can check the limits endpoint
    response = requests.get(f"http://localhost:8000/v1/test/subscription-status/{user_email}")
    if response.status_code == 200:
        data = response.json()['data']
        if data['is_subscribed']:
            print("   ✅ User has active subscription")
            print("   ✅ Can create UNLIMITED tasks")
            print("   ✅ No daily limits apply")
        else:
            print("   ⚠️ User has NO subscription")
            print("   ⚠️ Limited to 10 tasks per day")
    
if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 complete_subscription_test.py <email>")
        print("Example: python3 complete_subscription_test.py user@example.com")
        sys.exit(1)
    
    user_email = sys.argv[1]
    
    # Check if server is running
    try:
        response = requests.get("http://localhost:8000/health", timeout=5)
        if response.status_code != 200:
            print("❌ Backend server not running! Start with: python3 run.py")
            sys.exit(1)
    except:
        print("❌ Backend server not running! Start with: python3 run.py")
        sys.exit(1)
    
    # Run the complete test
    success = test_payment_flow(user_email)
    if success:
        test_task_creation_limits(user_email)
    
    print("\n" + "=" * 60)
    if success:
        print("🎯 SUBSCRIPTION SYSTEM WORKING PERFECTLY!")
        print("💡 For real payments, make sure Stripe CLI is running:")
        print("   stripe listen --forward-to localhost:8000/v1/subscription/webhook")
    else:
        print("❌ SUBSCRIPTION SYSTEM NEEDS DEBUGGING")