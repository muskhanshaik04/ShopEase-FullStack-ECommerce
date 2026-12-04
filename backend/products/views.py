
from rest_framework import generics
from .models import Product
from .serializers import ProductSerializer


class ProductListAPIView(generics.ListAPIView):

    queryset = Product.objects.filter(is_available=True)

    serializer_class = ProductSerializer
