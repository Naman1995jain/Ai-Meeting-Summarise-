#!/usr/bin/env python3
"""
Stripe Webhook Simulator for local development.
This simulates real Stripe webhook events to test the webhook handler.
"""

import requests
import json
import hmac
import hashlib
import time
from datetime import datetime

# Configuration
WEBHOOK_URL = "http://localhost:8000/v1/subscription/webhook"
WEBHOOK_SECRET = "whsec_92128549083b851c0506a3949dc2c4a11c24fe67ea2abb175b1647e19565ea6e"

def create_stripe_signature(payload: str, secret: str) -> str:
    """Create a Stripe-compatible signature for webhook verification"""
    timestamp = str(int(time.time()))
    payload_for_signature = f"{timestamp}.{payload}"
    
    # Create signature
    signature = hmac.new(
        secret.encode('utf-8'),
        payload_for_signature.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()
    
    return f"t={timestamp},v1={signature}"

def simulate_checkout_completed(customer_email: str, customer_id: str = None):
    """Simulate a successful checkout.session.completed event"""
    
    if not customer_id:
        customer_id = f"cus_test_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
    
    # Stripe webhook payload for checkout.session.completed
    webhook_payload = {
        "id": f"evt_test_{datetime.now().strftime('%Y%m%d_%H%M%S')}",
        "object": "event",
        "api_version": "2020-08-27",
        "created": int(time.time()),
        "data": {
            "object": {
                "id": f"cs_test_{datetime.now().strftime('%Y%m%d_%H%M%S')}",
                "object": "checkout.session",
                "customer": customer_id,
                "customer_details": {
                    "email": customer_email,
                    "name": "Test User"
                },
                "payment_status": "paid",
                "status": "complete",
                "mode": "subscription"
            }
        },
        "livemode": False,
        "pending_webhooks": 1,
        "request": {
            "id": None,
            "idempotency_key": None
        },
        "type": "checkout.session.completed"
    }
    
    payload_str = json.dumps(webhook_payload)
    signature = create_stripe_signature(payload_str, WEBHOOK_SECRET)
    
    headers = {
        "Content-Type": "application/json",
        "Stripe-Signature": signature
    }
    
    print(f"🎯 Simulating checkout.session.completed for {customer_email}")
    print(f"   Customer ID: {customer_id}")
    print(f"   Payload: {payload_str[:100]}...")
    
    response = requests.post(WEBHOOK_URL, data=payload_str, headers=headers)
    
    if response.status_code == 200:
        print("✅ Webhook processed successfully!")
        print(f"   Response: {response.json()}")
    else:
        print(f"❌ Webhook failed: {response.status_code}")
        print(f"   Error: {response.text}")
    
    return response.status_code == 200

def simulate_subscription_cancelled(customer_id: str):
    """Simulate a customer.subscription.deleted event"""
    
    webhook_payload = {
        "id": f"evt_test_{datetime.now().strftime('%Y%m%d_%H%M%S')}",
        "object": "event",
        "api_version": "2020-08-27",
        "created": int(time.time()),
        "data": {
            "object": {
                "id": f"sub_test_{datetime.now().strftime('%Y%m%d_%H%M%S')}",
                "object": "subscription",
                "customer": customer_id,
                "status": "canceled",
                "cancel_at_period_end": False,
                "canceled_at": int(time.time())
            }
        },
        "livemode": False,
        "pending_webhooks": 1,
        "request": {
            "id": None,
            "idempotency_key": None
        },
        "type": "customer.subscription.deleted"
    }
    
    payload_str = json.dumps(webhook_payload)
    signature = create_stripe_signature(payload_str, WEBHOOK_SECRET)
    
    headers = {
        "Content-Type": "application/json",
        "Stripe-Signature": signature
    }
    
    print(f"🚫 Simulating customer.subscription.deleted for {customer_id}")
    
    response = requests.post(WEBHOOK_URL, data=payload_str, headers=headers)
    
    if response.status_code == 200:
        print("✅ Webhook processed successfully!")
        print(f"   Response: {response.json()}")
    else:
        print(f"❌ Webhook failed: {response.status_code}")
        print(f"   Error: {response.text}")
    
    return response.status_code == 200

def test_webhook_flow(customer_email: str):
    """Test the complete webhook flow"""
    print("🎪 Testing Stripe Webhook Flow")
    print("=" * 40)
    
    customer_id = f"cus_test_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
    
    # 1. Simulate successful payment
    print(f"\n1. Simulating successful subscription payment...")
    success = simulate_checkout_completed(customer_email, customer_id)
    
    if not success:
        print("❌ Failed to process payment webhook")
        return
    
    # 2. Check subscription status
    print(f"\n2. Checking subscription status...")
    response = requests.get(f"http://localhost:8000/v1/test/subscription-status/{customer_email}")
    if response.status_code == 200:
        data = response.json()
        print(f"   Status: {data['data']['subscription_status']}")
        print(f"   Is Subscribed: {data['data']['is_subscribed']}")
    
    # 3. Wait a moment
    print(f"\n3. Waiting 2 seconds...")
    time.sleep(2)
    
    # 4. Simulate subscription cancellation
    print(f"\n4. Simulating subscription cancellation...")
    simulate_subscription_cancelled(customer_id)
    
    # 5. Check final status
    print(f"\n5. Checking final subscription status...")
    response = requests.get(f"http://localhost:8000/v1/test/subscription-status/{customer_email}")
    if response.status_code == 200:
        data = response.json()
        print(f"   Status: {data['data']['subscription_status']}")
        print(f"   Is Subscribed: {data['data']['is_subscribed']}")
    
    print("\n🎉 Webhook flow test completed!")

if __name__ == "__main__":
    import sys
    
    if len(sys.argv) < 2:
        print("Usage:")
        print("  python3 webhook_simulator.py test <email>     # Test complete webhook flow")
        print("  python3 webhook_simulator.py payment <email> # Simulate payment")
        print("  python3 webhook_simulator.py cancel <customer_id> # Simulate cancellation")
        sys.exit(1)
    
    command = sys.argv[1]
    
    if command == "test" and len(sys.argv) >= 3:
        email = sys.argv[2]
        test_webhook_flow(email)
    elif command == "payment" and len(sys.argv) >= 3:
        email = sys.argv[2]
        customer_id = sys.argv[3] if len(sys.argv) > 3 else None
        simulate_checkout_completed(email, customer_id)
    elif command == "cancel" and len(sys.argv) >= 3:
        customer_id = sys.argv[2]
        simulate_subscription_cancelled(customer_id)
    else:
        print("Invalid command or missing arguments")