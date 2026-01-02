-- Disable email confirmation requirement for development/testing
-- This allows users to login immediately after signup without confirming their email
-- Note: In production, you should re-enable this in Supabase dashboard under Authentication > Providers > Email

-- This is a configuration change that needs to be done in Supabase dashboard:
-- Go to: Authentication > Providers > Email
-- Uncheck "Confirm email"
-- OR set "Enable email confirmations" to OFF

-- For now, we'll create a workaround by allowing unconfirmed users to login
-- by updating the signup flow to auto-confirm users (not recommended for production)

-- Create a function to auto-confirm users after signup
CREATE OR REPLACE FUNCTION public.auto_confirm_user()
RETURNS TRIGGER AS $$
BEGIN
  -- This trigger will run after user signup
  -- Note: This is a workaround and should be replaced with proper email confirmation in production
  UPDATE auth.users
  SET email_confirmed_at = NOW()
  WHERE id = NEW.id AND email_confirmed_at IS NULL;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Note: The above trigger approach requires SUPERUSER access which we don't have
-- Instead, we'll handle this in the application layer with better error messages
