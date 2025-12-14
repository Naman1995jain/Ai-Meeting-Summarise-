import stripe
from app.config import settings
from typing import Dict, Any, Optional
import logging

# Configure Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY

logger = logging.getLogger(__name__)

class StripeService:
    @staticmethod
    def get_customer_subscription(customer_id: str) -> Optional[Dict[str, Any]]:
        """Get customer subscription details from Stripe"""
        try:
            # Get customer details
            customer = stripe.Customer.retrieve(customer_id)
            
            # Get customer's subscriptions
            subscriptions = stripe.Subscription.list(customer=customer_id, limit=1)
            
            if not subscriptions.data:
                return {
                    "customer_email": customer.email,
                    "subscription_status": "no_subscription",
                    "subscription_id": None,
                    "current_period_end": None
                }
            
            subscription = subscriptions.data[0]
            
            # Safely get product_id
            product_id = None
            try:
                if hasattr(subscription, 'items') and subscription.items and hasattr(subscription.items, 'data'):
                    if len(subscription.items.data) > 0:
                        product_id = subscription.items.data[0].price.product
            except Exception as e:
                logger.warning(f"Could not get product_id: {e}")
            
            return {
                "customer_email": customer.email,
                "subscription_status": subscription.status,
                "subscription_id": subscription.id,
                "current_period_end": getattr(subscription, 'current_period_end', None),
                "product_id": product_id
            }
        except Exception as e:
            logger.error(f"Error getting customer subscription: {e}")
            return None

    @staticmethod
    def create_customer_portal_session(customer_id: str) -> Optional[str]:
        """Create a billing portal session for the customer"""
        try:
            session = stripe.billing_portal.Session.create(
                customer=customer_id,
                return_url=settings.FRONTEND_URL
            )
            return session.url
        except Exception as e:
            logger.error(f"Error creating portal session: {e}")
            return None

    @staticmethod
    def get_price_for_product(product_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve a price for a given Stripe product id.

        Prefers a recurring monthly price if present for monthly products,
        or yearly price for yearly products, otherwise returns the first
        active price for the product.
        """
        try:
            prices = stripe.Price.list(product=product_id, active=True, limit=10)
            if not prices or not getattr(prices, 'data', None):
                return None

            # Try to find appropriate recurring price based on product type
            monthly_price = None
            yearly_price = None
            first_price = None
            
            for p in prices.data:
                if not first_price:
                    first_price = p
                recurring = getattr(p, 'recurring', None)
                if recurring:
                    interval = getattr(recurring, 'interval', None)
                    if interval == 'month':
                        monthly_price = p
                    elif interval == 'year':
                        yearly_price = p

            # Choose the appropriate price based on what's available
            # Prefer yearly for yearly products, monthly for monthly products
            chosen = None
            if yearly_price:
                chosen = yearly_price
            elif monthly_price:
                chosen = monthly_price
            else:
                chosen = first_price
                
            if not chosen:
                return None

            unit_amount = getattr(chosen, 'unit_amount', None)
            currency = getattr(chosen, 'currency', None)
            interval = getattr(getattr(chosen, 'recurring', None), 'interval', None)

            # Format display amount (handle cents)
            display = None
            if unit_amount is not None and currency:
                # Stripe amounts are in the smallest currency unit (cents for USD)
                amount = unit_amount / 100.0
                # Simple USD formatting - frontend can do better if needed
                if interval == 'month':
                    display = f"${amount:.2f}/mo"
                elif interval == 'year':
                    # For yearly, show monthly equivalent
                    monthly_equivalent = amount / 12.0
                    display = f"${monthly_equivalent:.2f}/mo"
                else:
                    display = f"${amount:.2f}"

            return {
                'price_id': getattr(chosen, 'id', None),
                'unit_amount': unit_amount,
                'currency': currency,
                'interval': interval,
                'display_price': display
            }

        except Exception as e:
            logger.error(f"Error fetching prices for product {product_id}: {e}")
            return None