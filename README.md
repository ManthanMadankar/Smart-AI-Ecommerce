# 🛒 Smart AI E-Commerce Platform

An intelligent, full-stack e-commerce application built with React, FastAPI, PostgreSQL, and Machine Learning. The platform combines online shopping functionality with AI-powered demand forecasting, customer purchase prediction, and fraud detection to support smarter business decisions.

## 🌐 Live Application

| Component | Live URL |
|---|---|
| Frontend Website | https://smart-ai-ecommerce.onrender.com |


## 🚀 Main Features

### 👤 Customer Features
- Customer registration and login
- Secure JWT-based authentication
- Browse available products
- Search for products
- View product details and images
- Add products to shopping cart
- Place orders
- View order history
- Track order details
- Online payment integration using Razorpay test mode

### 🛠️ Admin Features
- Secure administrator login
- Admin dashboard
- Add new products
- Update product information
- Delete products
- Upload product images
- Manage product inventory
- View customer orders
- Manage order information
- Access AI-powered analytics and predictions

## 🤖 Artificial Intelligence & Machine Learning

The platform includes machine-learning features to help administrators understand customer behavior and product demand.

### 1. 📦 AI-Based Demand Forecasting

Demand forecasting estimates how much of each product customers may purchase in the near future.

**Forecasting period:**
- Historical product sales are used to understand demand patterns.
- The system generates product demand predictions for the next **7 days**.
- Predictions help administrators understand which products may have higher or lower demand.

**Business benefits:**
- Identify products with expected high demand.
- Plan inventory and stock availability.
- Reduce the risk of stock shortages.
- Avoid unnecessary overstocking.
- Support better inventory planning.

### 2. 👥 Customer Purchase Prediction

Customer purchase prediction analyzes historical customer activity to estimate future purchase behavior.

**Prediction configuration:**
- Historical feature window: **90 days**.
- Prediction horizon: **30 days**.
- Uses customer and purchase-related information to prepare model features.
- Helps identify customers with a higher likelihood of purchasing.

**Business benefits:**
- Understand customer purchase behavior.
- Identify potential future buyers.
- Support targeted marketing campaigns.
- Improve customer engagement.
- Help administrators make data-driven decisions.

### 3. 🚨 Fraud Detection

The application includes fraud-detection functionality to help identify potentially suspicious transactions or customer activity.

**Purpose:**
- Identify potentially unusual transaction patterns.
- Support transaction risk analysis.
- Help administrators review suspicious activity.

### 4. 📊 AI-Powered Business Insights

AI features help administrators use historical business information to make better decisions.

- Product demand analysis.
- Customer purchase behavior analysis.
- Future demand estimation.
- Inventory planning support.
- Data-driven business decisions.

## 🧠 AI Prediction Time Period Summary

| AI Feature | Historical Data / Window | Prediction Period |
|---|---:|---:|
| Demand Forecasting | Historical product sales data | Next 7 days |
| Customer Purchase Prediction | Previous 90 days | Next 30 days |
| Fraud Detection | Available transaction/activity data | Risk analysis |

*Prediction results depend on the available database records, data quality, and successful model execution. The configured time windows describe the model's intended behavior, not a guarantee of prediction accuracy.*

## 🛠️ Technologies Used

### Frontend
- React.js
- Vite
- JavaScript
- HTML5
- CSS3

### Backend
- Python
- FastAPI
- SQLAlchemy
- REST API
- JWT Authentication

### Database
- PostgreSQL

### Artificial Intelligence & Machine Learning
- Python
- Machine Learning
- Predictive Analytics
- Demand Forecasting
- Customer Purchase Prediction
- Fraud Detection

### Payment Integration
- Razorpay Test Mode

### Deployment & Version Control
- Git
- GitHub
- Render

## 🏗️ System Architecture

```text
                 CUSTOMER / ADMIN
                        |
                        v
                REACT FRONTEND
                        |
                        v
                  FASTAPI BACKEND
                        |
             -----------------------
             |          |          |
             v          v          v
         PostgreSQL   AI/ML     Image Uploads
                      Models
                        |
             -----------------------
             |          |          |
             v          v          v
          Demand    Purchase    Fraud
        Forecasting Prediction Detection
             |
             v
       NEXT 7 DAYS FORECAST
```

## 📁 Project Structure

```text
Smart-AI-Ecommerce/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── AdminDashboard.jsx
│   │   ├── Auth.jsx
│   │   ├── Cart.jsx
│   │   ├── Checkout.jsx
│   │   ├── Dashboard.jsx
│   │   ├── MyOrders.jsx
│   │   ├── OrderDetails.jsx
│   │   ├── ProductDetails.jsx
│   │   ├── App.jsx
│   │   └── api.js
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── ai/
│   │   ├── auth/
│   │   ├── image_routes.py
│   │   └── purchase_prediction_routes.py
│   ├── uploads/
│   ├── main.py
│   └── requirements.txt
│
└── README.md
```

## ⚙️ Installation and Local Setup

### Prerequisites

Install the following:
- Python
- Node.js and npm
- PostgreSQL
- Git

### Step 1: Clone the Repository

```bash
git clone https://github.com/ManthanMadankar/Smart-AI-Ecommerce.git
cd Smart-AI-Ecommerce
```

### Step 2: Backend Setup

```bash
cd backend
pip install -r requirements.txt
```

Configure the required backend environment variables, including PostgreSQL database credentials and JWT secret.

Start the backend:

```bash
uvicorn main:app --reload
```

Backend URL:

```text
http://127.0.0.1:8000
```

### Step 3: Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create or configure the frontend environment variable:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

## 🔐 Environment Variables

Configure the necessary environment variables in the deployment platform or local environment.

**Backend variables may include:**
- Database host
- Database port
- Database name
- Database username
- Database password
- JWT secret key
- Razorpay test credentials

**Frontend variable:**

```env
VITE_API_URL=https://smart-ai-backend-lddr.onrender.com
```

Never publish database passwords, JWT secrets, or payment credentials in the repository.

## ☁️ Deployment

The application is deployed using Render.

- Frontend is deployed as a Render Static Site.
- Backend is deployed as a Render Web Service.
- PostgreSQL is used for database storage.
- Frontend communicates with the backend through the deployed API URL.

## 🔮 Future Enhancements

- Personalized product recommendations
- Advanced customer segmentation
- Improved AI prediction accuracy
- Real-time inventory alerts
- Advanced sales analytics
- More payment gateway options
- Persistent cloud-based product image storage



Refer to the repository for licensing information.
