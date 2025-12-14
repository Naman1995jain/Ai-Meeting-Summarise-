#!/usr/bin/env python3
"""
Test script for subscription functionality.
Use this to test the subscription system locally without needing real Stripe webhooks.
"""

import requests
import json
import sys
from datetime import datetime

# Configuration
BASE_URL = "http://localhost:8000"
TEST_EMAIL = "test@example.com"  # Change this to your test user email

def test_subscription_flow():
    """Test the complete subscription flow"""
    print("🧪 Testing Complete Subscription Flow\n")
    
    # Test with test user first (no auth needed for test endpoints)
    test_email = "test@example.com"
    print(f"1. Testing with user: {test_email}")
    
    # Activate subscription
    print("   Activating subscription...")
    result = activate_subscription(test_email)
    print(f"   Result: {result}\n")
    
    # Deactivate subscription
    print("   Deactivating subscription...")
    result = deactivate_subscription(test_email)
    print(f"   Result: {result}\n")
    
    # Test user listing
    print("2. Testing user listing...")
    users = list_users()
    print(f"   Users found: {len(users)} users\n")
    if users:
        for user in users[:3]:  # Show first 3 users
            print(f"   - {user.get('email', 'N/A')} (Subscribed: {user.get('is_subscribed', False)})")
        if len(users) > 3:
            print(f"   ... and {len(users) - 3} more users")
    print()
    
    print("✅ Basic subscription flow test completed!")
    print("ℹ️  Note: Full API tests require JWT authentication from the frontend")

def list_all_users():
    """List all users and their subscription status"""
    print("\n👥 Listing all users")
    print("=" * 30)
    
    response = requests.get(f"{BASE_URL}/v1/test/users")
    if response.status_code == 200:
        data = response.json()
        users = data['data']['users']
        
        for user in users:
            print(f"\n📧 {user['email']}")
            print(f"   ID: {user['id']}")
            print(f"   Subscribed: {user['is_subscribed']}")
            print(f"   Status: {user['subscription_status']}")
            if user['subscription_end_date']:
                print(f"   Expires: {user['subscription_end_date']}")
    else:
        print(f"❌ Error: {response.status_code} - {response.text}")

def activate_subscription(email: str):
    """Activate subscription for a user"""
    try:
        response = requests.post(
            f"{BASE_URL}/test/activate",
            params={"email": email},
            timeout=10
        )
        return response.json()
    except Exception as e:
        return {"error": str(e)}

def deactivate_subscription(email: str):
    """Deactivate subscription for a user"""
    try:
        response = requests.post(
            f"{BASE_URL}/test/deactivate",
            params={"email": email},
            timeout=10
        )
        return response.json()
    except Exception as e:
        return {"error": str(e)}

def list_users():
    """List all users"""
    try:
        response = requests.get(
            f"{BASE_URL}/test/users",
            timeout=10
        )
        return response.json()
    except Exception as e:
        return {"error": str(e)}

def main():
    """Main function with command line interface"""
    if len(sys.argv) < 2:
        print("Usage:")
        print("  python3 test_subscription.py test           # Run full test")
        print("  python3 test_subscription.py users          # List all users")
        print("  python3 test_subscription.py activate <email> [days]  # Activate subscription")
        print("  python3 test_subscription.py status <email> # Check status")
        return
    
    command = sys.argv[1]
    
    if command == "test":
        test_subscription_flow()
    elif command == "users":
        list_all_users()
    elif command == "activate" and len(sys.argv) >= 3:
        email = sys.argv[2]
        days = int(sys.argv[3]) if len(sys.argv) > 3 else 30
        activate_subscription(email)
    elif command == "status" and len(sys.argv) >= 3:
        email = sys.argv[2]
        response = requests.get(f"{BASE_URL}/v1/test/subscription-status/{email}")
        if response.status_code == 200:
            data = response.json()
            print(f"📧 {data['data']['email']}")
            print(f"   Subscribed: {data['data']['is_subscribed']}")
            print(f"   Status: {data['data']['subscription_status']}")
            if data['data']['subscription_end_date']:
                print(f"   Expires: {data['data']['subscription_end_date']}")
        else:
            print(f"❌ Error: {response.status_code} - {response.text}")
    else:
        print("Invalid command. Use 'test', 'users', 'activate', or 'status'")

if __name__ == "__main__":
    main()