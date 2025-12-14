#!/usr/bin/env python3
"""
Local Subscription Testing Tool

This script demonstrates how to test subscription functionality locally
without needing real Stripe webhooks.
"""

import requests
import json
import sys
from typing import Dict, Any

BASE_URL = "http://127.0.0.1:8000/v1"

def check_server():
    """Check if the server is running"""
    try:
        response = requests.get(f"{BASE_URL}/test/users", timeout=5)
        return response.status_code == 200
    except:
        return False

def list_users() -> Dict[str, Any]:
    """List all users in the system"""
    try:
        response = requests.get(f"{BASE_URL}/test/users", timeout=10)
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {"error": str(e)}

def activate_subscription(email: str) -> Dict[str, Any]:
    """Activate subscription for a user"""
    try:
        payload = {
            "email": email,
            "stripe_customer_id": f"test_customer_{email.replace('@', '_').replace('.', '_')}",
            "duration_days": 30
        }
        response = requests.post(
            f"{BASE_URL}/test/activate-subscription",
            json=payload,
            timeout=10
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {"error": str(e)}

def deactivate_subscription(email: str) -> Dict[str, Any]:
    """Deactivate subscription for a user"""
    try:
        response = requests.post(
            f"{BASE_URL}/test/deactivate-subscription",
            params={"email": email},
            timeout=10
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {"error": str(e)}

def get_subscription_status(email: str) -> Dict[str, Any]:
    """Get subscription status for a user"""
    try:
        response = requests.get(
            f"{BASE_URL}/test/subscription-status/{email}",
            timeout=10
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {"error": str(e)}

def reset_daily_count(email: str) -> Dict[str, Any]:
    """Reset daily task count for a user"""
    try:
        response = requests.post(
            f"{BASE_URL}/test/reset-daily-count",
            params={"email": email},
            timeout=10
        )
        response.raise_for_status()
        return response.json()
    except Exception as e:
        return {"error": str(e)}

def print_json(data):
    """Pretty print JSON data"""
    print(json.dumps(data, indent=2, default=str))

def main():
    """Main testing function"""
    print("🧪 Local Subscription Testing Tool")
    print("=" * 50)
    
    # Check if server is running
    if not check_server():
        print("❌ Server is not running!")
        print("Please start the backend server first:")
        print("   cd backend && python3 run.py")
        return 1
    
    print("✅ Server is running")
    print()
    
    # Get command line arguments
    if len(sys.argv) < 2:
        print("Usage:")
        print("  python3 test_local_subscription.py <command> [email]")
        print()
        print("Commands:")
        print("  users                    - List all users")
        print("  activate <email>         - Activate subscription for user")
        print("  deactivate <email>       - Deactivate subscription for user")
        print("  status <email>           - Get subscription status")
        print("  reset <email>            - Reset daily task count")
        print("  demo                     - Run full demo")
        return 1
    
    command = sys.argv[1].lower()
    
    if command == "users":
        print("📋 Listing all users...")
        result = list_users()
        print_json(result)
        
    elif command == "demo":
        print("🎬 Running subscription demo...")
        test_email = "demo@example.com"
        
        print(f"\n1. 📋 Listing users before test...")
        users = list_users()
        print_json(users)
        
        print(f"\n2. ✅ Activating subscription for {test_email}...")
        activate_result = activate_subscription(test_email)
        print_json(activate_result)
        
        print(f"\n3. 📊 Checking subscription status...")
        status_result = get_subscription_status(test_email)
        print_json(status_result)
        
        print(f"\n4. 🔄 Resetting daily count...")
        reset_result = reset_daily_count(test_email)
        print_json(reset_result)
        
        print(f"\n5. ❌ Deactivating subscription...")
        deactivate_result = deactivate_subscription(test_email)
        print_json(deactivate_result)
        
        print(f"\n6. 📊 Final status check...")
        final_status = get_subscription_status(test_email)
        print_json(final_status)
        
        print("\n✅ Demo completed!")
        
    elif command in ["activate", "deactivate", "status", "reset"]:
        if len(sys.argv) < 3:
            print("❌ Email address required for this command")
            return 1
            
        email = sys.argv[2]
        
        if command == "activate":
            print(f"✅ Activating subscription for {email}...")
            result = activate_subscription(email)
            
        elif command == "deactivate":
            print(f"❌ Deactivating subscription for {email}...")
            result = deactivate_subscription(email)
            
        elif command == "status":
            print(f"📊 Getting subscription status for {email}...")
            result = get_subscription_status(email)
            
        elif command == "reset":
            print(f"🔄 Resetting daily count for {email}...")
            result = reset_daily_count(email)
        
        print_json(result)
        
    else:
        print(f"❌ Unknown command: {command}")
        return 1
    
    return 0

if __name__ == "__main__":
    sys.exit(main())