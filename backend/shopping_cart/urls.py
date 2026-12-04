
from django.urls import path

from .views import (
    CartAPIView,
    AddToCartAPIView,
    UpdateCartItemAPIView,
    RemoveCartItemAPIView
)

urlpatterns = [
    path('', CartAPIView.as_view(), name='cart'),

    path('add/', AddToCartAPIView.as_view(), name='add-to-cart'),

    path(
        'update/<int:item_id>/',
        UpdateCartItemAPIView.as_view(),
        name='update-cart-item'
    ),

    path(
        'remove/<int:item_id>/',
        RemoveCartItemAPIView.as_view(),
        name='remove-cart-item'
    ),
]
