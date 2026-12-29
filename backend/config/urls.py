
from django.contrib import admin
from django.urls import path, include
from django.http import JsonResponse


def home(request):
    return JsonResponse({
        "message": "Welcome to ShopEase API",
        "status": "Backend is running successfully",
        "endpoints": {
            "products": "/api/products/",
            "accounts": "/api/accounts/",
            "cart": "/api/cart/",
            "admin": "/admin/"
        }
    })


urlpatterns = [
    path('', home, name='home'),
    path('admin/', admin.site.urls),
    path('api/products/', include('products.urls')),
    path('api/accounts/', include('accounts.urls')),
    path('api/cart/', include('shopping_cart.urls')),
]
