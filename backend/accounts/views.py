
from django.contrib.auth import authenticate
from django.contrib.auth.models import User

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.authtoken.models import Token

from .serializers import RegisterSerializer


class RegisterAPIView(APIView):

    permission_classes = [AllowAny]

    def post(self, request):

        serializer = RegisterSerializer(data=request.data)

        if serializer.is_valid():
            user = serializer.save()

            token, created = Token.objects.get_or_create(
                user=user
            )

            return Response({
                "message": "Registration successful",
                "token": token.key,
                "username": user.username,
                "full_name": user.first_name,
                "email": user.email
            }, status=status.HTTP_201_CREATED)

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


class LoginAPIView(APIView):

    permission_classes = [AllowAny]

    def post(self, request):

        email = request.data.get('email', '').strip().lower()
        password = request.data.get('password')

        try:
            user_record = User.objects.get(email__iexact=email)

            user = authenticate(
                username=user_record.username,
                password=password
            )

        except User.DoesNotExist:
            user = None

        if user is not None:

            token, created = Token.objects.get_or_create(
                user=user
            )

            return Response({
                "message": "Login successful",
                "token": token.key,
                "username": user.username,
                "full_name": user.first_name,
                "email": user.email
            }, status=status.HTTP_200_OK)

        return Response({
            "error": "Invalid email or password"
        }, status=status.HTTP_401_UNAUTHORIZED)


class LogoutAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        request.user.auth_token.delete()

        return Response({
            "message": "Logout successful"
        }, status=status.HTTP_200_OK)


class ProfileAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        return Response({
            "username": request.user.username,
            "full_name": request.user.first_name,
            "email": request.user.email
        })
