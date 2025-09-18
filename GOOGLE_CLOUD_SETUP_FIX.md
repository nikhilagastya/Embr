# Fix Google Cloud Console Configuration

## 🚨 **Current Issue**
Error: `redirect_uri_mismatch` - The redirect URI in the request doesn't match what's configured in Google Cloud Console.

## 🔧 **Solution: Update Google Cloud Console**

### **Step 1: Go to Google Cloud Console**
1. Open [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project
3. Go to **APIs & Services** → **Credentials**
4. Click on your OAuth 2.0 Client ID

### **Step 2: Update Authorized Redirect URIs**

**Replace your current redirect URIs with these exact URIs:**

For **Web Development**:
```
http://localhost:3000
http://localhost:19006
http://localhost:8081
```

For **Web Production** (when you deploy):
```
https://your-domain.com
```

### **Step 3: Authorized JavaScript Origins**

Add these origins:
```
http://localhost:3000
http://localhost:19006
http://localhost:8081
```

### **Step 4: Save Changes**
Click **SAVE** in Google Cloud Console

---

## 🔄 **Alternative: Use Expo's Auth Proxy**

If you want to use Expo's auth proxy (recommended for development), update your redirect URIs to:

```
https://auth.expo.io/@your-username/your-app-name
```

To find your exact Expo auth URL, run this in your project:
```bash
npx expo install expo-auth-session
npx expo start
# Then check the console output for the auth URL
```

---

## 🎯 **Current Configuration**

Your current environment:
- **Client ID**: `277683829604-lr21bqtsatm0eicaephloms8udij401v.apps.googleusercontent.com`
- **Expected Redirect**: Based on your local development server

**Make sure your Google Cloud Console redirect URIs match exactly what the app is sending.**

---

## 🧪 **Quick Test**

After updating Google Cloud Console:
1. Wait 5-10 minutes for Google's changes to propagate
2. Try the OAuth flow again
3. Check browser console for the exact redirect URI being used
4. Ensure it matches what you configured in Google Cloud Console

---

## 🔍 **Debug the Redirect URI**

To see exactly what redirect URI your app is using:

1. Open browser developer tools
2. Go to Network tab
3. Try the OAuth flow
4. Look for the Google OAuth request
5. Check the `redirect_uri` parameter in the request
6. Add this exact URI to Google Cloud Console

The redirect URI must match **exactly** - including protocol (http/https), domain, port, and path.