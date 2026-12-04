
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers


class RegisterSerializer(serializers.ModelSerializer):

    full_name = serializers.CharField(
        max_length=150,
        write_only=True
    )

    email = serializers.EmailField()

    password = serializers.CharField(
        write_only=True,
        validators=[validate_password]
    )

    class Meta:
        model = User
        fields = ['full_name', 'email', 'password']

    def validate_email(self, value):
        value = value.strip().lower()

        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "This email is already registered."
            )

        return value

    def create(self, validated_data):

        full_name = validated_data.pop('full_name').strip()
        email = validated_data['email']

        username_base = email.split('@')[0][:140]
        username = username_base
        counter = 1

        while User.objects.filter(username=username).exists():
            suffix = f"_{counter}"
            username = username_base[:150 - len(suffix)] + suffix
            counter += 1

        user = User.objects.create_user(
            username=username,
            email=email,
            password=validated_data['password'],
            first_name=full_name
        )

        return user
