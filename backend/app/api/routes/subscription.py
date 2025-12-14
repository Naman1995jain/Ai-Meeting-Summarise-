from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Security, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.subscription_service import SubscriptionService
from app.core.stripe_service import StripeService
from app.schemas.database.user import User, SubscriptionLimits
from app.utils.jwt_verification import verify_jwt_user, security
from app.utils.responses import APIResponse, error_messages
from app.config import settings
import logging
from typing import Dict, Any
from pydantic import BaseModel
import stripe

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1/subscription", tags=["subscription"])

# Pydantic schemas for request/response
class SubscriptionStatusResponse(BaseModel):
    is_subscribed: bool
    subscription_status: str
    subscription_start_date: str = None
    subscription_end_date: str = None
    stripe_customer_id: str = None

class TaskLimitCheckResponse(BaseModel):
    can_create: bool
    reason: str
    current_count: int
    daily_limit: int = None
    subscription_link: str = None

class UpdateLimitRequest(BaseModel):
    limit_value: int

@router.get("/status", response_model=Dict[str, Any])
async def get_subscription_status(
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Get the subscription status for the authenticated user.
    """
    logger.info("Checking subscription status")
    try:
        user = verify_jwt_user(credentials, db)
        logger.info(f"Checking subscription status for user_id: {user.id}")
    except Exception as e:
        logger.error(f"JWT verification failed: {str(e)}")
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        subscription_status = SubscriptionService.get_subscription_status(user)
        logger.info(f"Subscription status for user {user.id}: {subscription_status}")
        
        return APIResponse.success(
            data=subscription_status,
            message="Subscription status retrieved successfully"
        )
    except Exception as e:
        logger.error(f"Error getting subscription status for user_id={user.id}: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.get("/task-limits", response_model=Dict[str, Any])
async def check_task_limits(
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Check if the user can create a task based on their subscription and daily limits.
    """
    logger.info("Checking task limits")
    try:
        user = verify_jwt_user(credentials, db)
        logger.info(f"Checking task limits for user_id: {user.id}")
    except Exception as e:
        logger.error(f"JWT verification failed: {str(e)}")
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        limit_check = SubscriptionService.can_user_create_task(user, db)
        logger.info(f"Task limit check for user {user.id}: {limit_check}")
        
        return APIResponse.success(
            data=limit_check,
            message="Task limits checked successfully"
        )
    except Exception as e:
        logger.error(f"Error checking task limits for user_id={user.id}: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.get("/customer-subscription", response_model=Dict[str, Any])
async def get_customer_subscription(
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Get detailed subscription information from Stripe for the authenticated user.
    Checks both monthly and yearly customer IDs.
    """
    logger.info("Getting customer subscription details")
    try:
        user = verify_jwt_user(credentials, db)
        logger.info(f"Getting subscription details for user_id: {user.id}")
        
        # Check for either monthly or yearly customer ID
        customer_id = user.year_stripe_customer_id or user.stripe_customer_id
        
        if not customer_id:
            return APIResponse.error("User is not subscribed", 404)
        
        stripe_details = StripeService.get_customer_subscription(customer_id)
        if not stripe_details:
            return APIResponse.error("Failed to fetch subscription details", 500)
            
        return APIResponse.success(
            data=stripe_details,
            message="Subscription details retrieved successfully"
        )
        
    except Exception as e:
        logger.error(f"Error getting customer subscription details: {e}", exc_info=True)
        return APIResponse.error("Failed to get subscription details", 500)

@router.get("/customer-portal", response_model=Dict[str, Any])
async def get_customer_portal(
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Create a Stripe Customer Portal session for subscription management.
    Checks both monthly and yearly customer IDs.
    """
    logger.info("Creating customer portal session")
    try:
        user = verify_jwt_user(credentials, db)
        logger.info(f"Creating portal session for user_id: {user.id}")
        
        # Check for either monthly or yearly customer ID
        customer_id = user.year_stripe_customer_id or user.stripe_customer_id
        
        if not customer_id:
            return APIResponse.error("User is not subscribed", 404)
        
        portal_url = StripeService.create_customer_portal_session(customer_id)
        if not portal_url:
            return APIResponse.error("Failed to create portal session", 500)
            
        return APIResponse.success(
            data={"portal_url": portal_url},
            message="Portal session created successfully"
        )
        
    except Exception as e:
        logger.error(f"Error creating customer portal session: {e}", exc_info=True)
        return APIResponse.error("Failed to create portal session", 500)

@router.get("/payment-link", response_model=Dict[str, Any])
async def get_payment_link() -> Dict[str, Any]:
    """
    Get the Stripe payment link for monthly subscription.
    """
    logger.info("Getting payment link")
    try:
        return APIResponse.success(
            data={
                "payment_link": settings.SUBSCRIPTION_PAYMENT_LINK,
                "description": "Subscribe for unlimited task creation"
            },
            message="Payment link retrieved successfully"
        )
    except Exception as e:
        logger.error(f"Error getting payment link: {e}", exc_info=True)
        return APIResponse.error("Error retrieving payment link", 500)


@router.get("/yearly-payment-link", response_model=Dict[str, Any])
async def get_yearly_payment_link() -> Dict[str, Any]:
    """
    Get the Stripe payment link for yearly subscription.
    """
    logger.info("Getting yearly payment link")
    try:
        return APIResponse.success(
            data={
                "payment_link": settings.YEARLY_SUBSCRIPTION_PAYMENT_LINK,
                "description": "Subscribe yearly for unlimited task creation with 20% discount"
            },
            message="Yearly payment link retrieved successfully"
        )
    except Exception as e:
        logger.error(f"Error getting yearly payment link: {e}", exc_info=True)
        return APIResponse.error("Error retrieving yearly payment link", 500)


@router.get("/price", response_model=Dict[str, Any])
async def get_price(product_id: str = None) -> Dict[str, Any]:
    """
    Get a Stripe price for a product id. If `product_id` is not provided,
    the server will attempt to use the configured `STRIPE_PRODUCT_ID` (monthly plan).
    """
    try:
        pid = product_id or settings.STRIPE_PRODUCT_ID
        if not pid:
            return APIResponse.error("Stripe product id is not configured", 400)

        price_info = StripeService.get_price_for_product(pid)
        if not price_info:
            return APIResponse.error("No price found for the given product", 404)

        return APIResponse.success(
            data=price_info,
            message="Price retrieved successfully"
        )
    except Exception as e:
        logger.error(f"Error retrieving price: {e}", exc_info=True)
        return APIResponse.error("Failed to retrieve price", 500)


@router.get("/yearly-price", response_model=Dict[str, Any])
async def get_yearly_price() -> Dict[str, Any]:
    """
    Get the Stripe price for the yearly subscription product.
    """
    try:
        pid = settings.STRIPE_YEARLY_PRODUCT_ID
        if not pid:
            return APIResponse.error("Stripe yearly product id is not configured", 400)

        price_info = StripeService.get_price_for_product(pid)
        if not price_info:
            return APIResponse.error("No price found for the yearly product", 404)

        return APIResponse.success(
            data=price_info,
            message="Yearly price retrieved successfully"
        )
    except Exception as e:
        logger.error(f"Error retrieving yearly price: {e}", exc_info=True)
        return APIResponse.error("Failed to retrieve yearly price", 500)

@router.get("/daily-limit", response_model=Dict[str, Any])
async def get_daily_limit(
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Get the current daily task limit setting (admin only - for now, open to all authenticated users).
    """
    logger.info("Getting daily limit")
    try:
        user = verify_jwt_user(credentials, db)
        logger.info(f"Getting daily limit for user_id: {user.id}")
    except Exception as e:
        logger.error(f"JWT verification failed: {str(e)}")
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        daily_limit = SubscriptionService.get_daily_task_limit(db)
        
        return APIResponse.success(
            data={"daily_limit": daily_limit},
            message="Daily limit retrieved successfully"
        )
    except Exception as e:
        logger.error(f"Error getting daily limit: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.put("/daily-limit", response_model=Dict[str, Any])
async def update_daily_limit(
    request: UpdateLimitRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Update the daily task limit (admin functionality - for now, open to all authenticated users).
    """
    logger.info(f"Updating daily limit to {request.limit_value}")
    try:
        user = verify_jwt_user(credentials, db)
        logger.info(f"Updating daily limit for user_id: {user.id}")
    except Exception as e:
        logger.error(f"JWT verification failed: {str(e)}")
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        if request.limit_value < 1:
            return APIResponse.error("Limit value must be at least 1", 400)
        
        # Get existing limit record
        limit_record = db.query(SubscriptionLimits).filter(
            SubscriptionLimits.limit_type == "daily_task_limit"
        ).first()
        
        if limit_record:
            limit_record.limit_value = request.limit_value
        else:
            limit_record = SubscriptionLimits(
                limit_type="daily_task_limit",
                limit_value=request.limit_value,
                description="Daily task creation limit for non-subscribers"
            )
            db.add(limit_record)
        
        db.commit()
        logger.info(f"Updated daily limit to {request.limit_value}")
        
        return APIResponse.success(
            data={"daily_limit": request.limit_value},
            message="Daily limit updated successfully"
        )
    except Exception as e:
        logger.error(f"Error updating daily limit: {e}", exc_info=True)
        db.rollback()
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.post("/webhook")
async def stripe_webhook(
    request: Request,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Handle Stripe webhook events for subscription management.
    """
    try:
        payload = await request.body()
        sig_header = request.headers.get('stripe-signature')
        
        if not sig_header:
            logger.error("Missing Stripe signature")
            return JSONResponse(
                status_code=400,
                content={"success": False, "error": "Missing Stripe signature"}
            )

        try:
            # Construct the Stripe event
            event = stripe.Webhook.construct_event(
                payload.decode('utf-8'),
                sig_header,
                settings.STRIPE_WEBHOOK_SECRET
            )
            logger.info(f"Received Stripe webhook event: {event.type}")
            
        except stripe.error.SignatureVerificationError as e:
            logger.error(f"Invalid signature: {e}")
            return JSONResponse(
                status_code=400,
                content={"success": False, "error": "Invalid signature"}
            )
        except Exception as e:
            logger.error(f"Error parsing webhook: {e}")
            return JSONResponse(
                status_code=400,
                content={"success": False, "error": "Invalid payload"}
            )

        # Handle different event types
        try:
            if event.type == 'checkout.session.completed':
                session = event.data.object
                customer_id = session.get('customer')
                customer_email = session.get('customer_details', {}).get('email')
                
                # Get the product ID to determine if it's monthly or yearly
                line_items = stripe.checkout.Session.list_line_items(session.get('id'))
                product_id = None
                if line_items.data:
                    product_id = line_items.data[0].price.product
                
                logger.info(f"Checkout completed for product: {product_id}")
                
                if customer_email and customer_id:
                    user = db.query(User).filter(User.email == customer_email).first()
                    if user:
                        # Check if it's yearly or monthly subscription based on product_id
                        from app.core.subscription_service import YEARLY_SUBSCRIPTION_PRODUCT_ID, SUBSCRIPTION_PRODUCT_ID
                        
                        if product_id == YEARLY_SUBSCRIPTION_PRODUCT_ID:
                            success = SubscriptionService.update_user_yearly_subscription(
                                user.id, customer_id, db
                            )
                            if success:
                                logger.info(f"Updated YEARLY subscription for user {user.id}")
                            else:
                                logger.error(f"Failed to update yearly subscription for user {user.id}")
                        elif product_id == SUBSCRIPTION_PRODUCT_ID:
                            success = SubscriptionService.update_user_subscription(
                                user.id, customer_id, db
                            )
                            if success:
                                logger.info(f"Updated MONTHLY subscription for user {user.id}")
                            else:
                                logger.error(f"Failed to update monthly subscription for user {user.id}")
                        else:
                            logger.warning(f"Unknown product ID: {product_id}")
                    else:
                        logger.warning(f"User not found for email {customer_email}")

            elif event.type == 'customer.subscription.deleted':
                subscription = event.data.object
                customer_id = subscription.get('customer')
                
                if customer_id:
                    # Check both monthly and yearly customer IDs
                    user = db.query(User).filter(
                        (User.stripe_customer_id == customer_id) | 
                        (User.year_stripe_customer_id == customer_id)
                    ).first()
                    if user:
                        # Determine which subscription to cancel
                        if user.stripe_customer_id == customer_id:
                            user.subscription_end_date = datetime.now(timezone.utc)
                            logger.info(f"Cancelled MONTHLY subscription for user {user.id}")
                        if user.year_stripe_customer_id == customer_id:
                            user.year_subscription_end_date = datetime.now(timezone.utc)
                            logger.info(f"Cancelled YEARLY subscription for user {user.id}")
                        
                        # If both subscriptions are ended, set is_subscribed to False
                        now = datetime.now(timezone.utc)
                        has_active_monthly = user.subscription_end_date and user.subscription_end_date > now
                        has_active_yearly = user.year_subscription_end_date and user.year_subscription_end_date > now
                        if not has_active_monthly and not has_active_yearly:
                            user.is_subscribed = False
                        
                        db.commit()
                    else:
                        logger.warning(f"User not found for Stripe customer {customer_id}")

            elif event.type == 'customer.subscription.updated':
                subscription = event.data.object
                customer_id = subscription.get('customer')
                
                if customer_id:
                    # Check both monthly and yearly customer IDs
                    user = db.query(User).filter(
                        (User.stripe_customer_id == customer_id) | 
                        (User.year_stripe_customer_id == customer_id)
                    ).first()
                    if user:
                        # Update subscription end date
                        if subscription.get('current_period_end'):
                            new_end_date = datetime.fromtimestamp(
                                subscription['current_period_end'], 
                                tz=timezone.utc
                            )
                            # Update the appropriate subscription based on customer ID match
                            if user.stripe_customer_id == customer_id:
                                user.subscription_end_date = new_end_date
                                logger.info(f"Updated MONTHLY subscription period for user {user.id}")
                            if user.year_stripe_customer_id == customer_id:
                                user.year_subscription_end_date = new_end_date
                                logger.info(f"Updated YEARLY subscription period for user {user.id}")
                            db.commit()
                    else:
                        logger.warning(f"User not found for Stripe customer {customer_id}")

            elif event.type == 'customer.subscription.created':
                subscription = event.data.object
                customer_id = subscription.get('customer')
                
                # Get product ID to determine if it's yearly or monthly
                product_id = None
                if subscription.get('items') and subscription['items'].get('data'):
                    product_id = subscription['items']['data'][0].get('price', {}).get('product')
                
                logger.info(f"Subscription created for product: {product_id}")
                
                if customer_id:
                    # First try to find user by customer IDs
                    user = db.query(User).filter(
                        (User.stripe_customer_id == customer_id) | 
                        (User.year_stripe_customer_id == customer_id)
                    ).first()
                    
                    # If not found, fetch customer details from Stripe to get email
                    if not user:
                        try:
                            customer = stripe.Customer.retrieve(customer_id)
                            if customer and customer.email:
                                user = db.query(User).filter(User.email == customer.email).first()
                        except Exception as e:
                            logger.error(f"Error fetching customer details from Stripe: {e}")
                    
                    if user:
                        from app.core.subscription_service import YEARLY_SUBSCRIPTION_PRODUCT_ID, SUBSCRIPTION_PRODUCT_ID
                        
                        user.is_subscribed = True
                        
                        # Determine if it's yearly or monthly based on product_id
                        if product_id == YEARLY_SUBSCRIPTION_PRODUCT_ID:
                            user.year_stripe_customer_id = customer_id
                            user.year_subscription_start_date = datetime.now(timezone.utc)
                            if subscription.get('current_period_end'):
                                user.year_subscription_end_date = datetime.fromtimestamp(
                                    subscription['current_period_end'], 
                                    tz=timezone.utc
                                )
                            logger.info(f"Created new YEARLY subscription for user {user.id}")
                        else:  # Default to monthly
                            user.stripe_customer_id = customer_id
                            user.subscription_start_date = datetime.now(timezone.utc)
                            if subscription.get('current_period_end'):
                                user.subscription_end_date = datetime.fromtimestamp(
                                    subscription['current_period_end'], 
                                    tz=timezone.utc
                                )
                            logger.info(f"Created new MONTHLY subscription for user {user.id}")
                        
                        db.commit()
                    else:
                        logger.warning(f"User not found or already subscribed for Stripe customer {customer_id}")

            # Return a 200 success response for any event type
            return JSONResponse(
                status_code=200,
                content={"success": True, "message": f"Webhook processed: {event.type}"}
            )

        except Exception as e:
            logger.error(f"Error processing webhook event: {e}", exc_info=True)
            return JSONResponse(
                status_code=500,
                content={"success": False, "error": "Error processing webhook"}
            )

    except Exception as e:
        logger.error(f"Unexpected error in webhook handler: {e}", exc_info=True)
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": "Internal server error"}
        )
        return {"status": "success"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error processing webhook: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Webhook processing error")