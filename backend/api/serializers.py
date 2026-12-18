from rest_framework import serializers
from rest_framework.validators import UniqueValidator
from django.contrib.auth import get_user_model
from .models import (
    Client, 
    ServiceOrder, 
    ServiceOrderEquipment, 
    InspectionResponse, 
    ServiceOrderSignature,
    FinancialRecord, 
    InspectionCategory, 
    InspectionItem,
    InspectionPhoto,
    TeamMember,
    PlatformCompany,
    Equipment,
    InspectionTemplate
)

User = get_user_model()

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password', 'first_name', 'last_name')

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', '')
        )
        return user

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 'role', 'is_superuser', 'is_active')

class ClientSerializer(serializers.ModelSerializer):
    active_orders_count = serializers.SerializerMethodField()
    logo = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = Client
        fields = '__all__'

    def get_active_orders_count(self, obj):
        return obj.service_orders.exclude(status='concluida').count()

    def update(self, instance, validated_data):
        # Verifica se o campo 'logo' veio explicitamente vazio no payload (indicando remoção)
        if 'logo' in validated_data and not validated_data['logo']:
            if instance.logo:
                # Apaga o ficheiro físico da pasta de media do servidor
                instance.logo.delete(save=False)
            instance.logo = None
            validated_data.pop('logo')

        return super().update(instance, validated_data)

class InspectionPhotoSerializer(serializers.ModelSerializer):
    label = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    class Meta:
        model = InspectionPhoto
        fields = ['id', 'template', 'service_order', 'label', 'image', 'created_at']
        extra_kwargs = {
            'template': {'required': False},
            'service_order': {'required': False},
            'image': {'required': False}
        }

class InspectionResponseSerializer(serializers.ModelSerializer):
    item_label = serializers.ReadOnlyField(source='item.label')
    category_title = serializers.ReadOnlyField(source='item.category.title')

    class Meta:
        model = InspectionResponse
        fields = ['id', 'item', 'item_label', 'category_title', 'status', 'value']


class ServiceOrderEquipmentSerializer(serializers.ModelSerializer):
    equipment_name = serializers.ReadOnlyField(source='equipment.name')
    equipment_location = serializers.ReadOnlyField(source='equipment.location')
    template_name = serializers.ReadOnlyField(source='template.name')
    categories = serializers.SerializerMethodField()

    class Meta:
        model = ServiceOrderEquipment
        fields = ['id', 'equipment', 'equipment_name', 'equipment_location', 'template', 'template_name', 'categories']

    def get_categories(self, obj):
        if not obj.template:
            return []
        
        # Mapeia as respostas já salvas para consulta rápida por item_id
        responses_map = {
            resp.item_id: resp for resp in obj.responses.all()
        }

        categories_data = []
        for cat in obj.template.categories.all():
            items_list = []
            for item in cat.items.all():
                resp = responses_map.get(item.id)
                items_list.append({
                    "id": item.id,
                    "label": item.label,
                    "status": resp.status if resp else (item.status or "SIM"),
                    "observation": resp.value if resp else (item.observation or "")
                })
            
            categories_data.append({
                "id": cat.id,
                "title": cat.title,
                "items": items_list
            })
        
        return categories_data

class ServiceOrderSignatureSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceOrderSignature
        fields = '__all__'

class ServiceOrderListSerializer(serializers.ModelSerializer):
    """Resposta reduzida para a listagem de ordens de serviço."""
    client_name = serializers.ReadOnlyField(source='client.name')

    class Meta:
        model = ServiceOrder
        fields = [
            'id',
            'os_number',
            'client_name',
            'execution_start',
            'status',
            'public_token',
        ]




class PublicPortalEquipmentSerializer(serializers.ModelSerializer):
    equipment_name = serializers.ReadOnlyField(source='equipment.name')
    equipment_location = serializers.ReadOnlyField(source='equipment.location')
    template_name = serializers.ReadOnlyField(source='template.name')
    categories = serializers.SerializerMethodField()

    class Meta:
        model = ServiceOrderEquipment
        fields = [
            'equipment_name',
            'equipment_location',
            'template_name',
            'categories',
        ]

    def get_categories(self, obj):
        if not obj.template:
            return []

        responses_map = {
            response.item_id: response
            for response in obj.responses.all()
        }

        result = []
        for category in obj.template.categories.all():
            items = []

            for item in category.items.all():
                response = responses_map.get(item.id)
                items.append({
                    'id': item.id,
                    'label': item.label,
                    'status': response.status if response else (item.status or 'SIM'),
                    'observation': (
                        response.value if response
                        else (item.observation or '')
                    ),
                })

            result.append({
                'id': category.id,
                'title': category.title,
                'items': items,
            })

        return result

class PublicPortalServiceOrderSerializer(serializers.ModelSerializer):
    client_name = serializers.ReadOnlyField(source='client.name')
    client_logo = serializers.SerializerMethodField()
    technicians_details = serializers.SerializerMethodField()
    signature_details = serializers.SerializerMethodField()
    order_equipments = PublicPortalEquipmentSerializer(many=True, read_only=True)
    photos = serializers.SerializerMethodField()

    class Meta:
        model = ServiceOrder
        fields = [
            'id',
            'os_number',
            'created_at',
            'execution_start',
            'execution_end',
            'check_in',
            'check_out',
            'execution_address',
            'instructions',
            'scope',
            'complementary_services',
            'conclusions',
            'status',
            'client_name',
            'client_logo',
            'technicians_details',
            'signature_details',
            'order_equipments',
            'photos',
        ]

    def get_photos(self, obj):
        request = self.context.get('request')
        result = []

        for photo in obj.photos.all():
            image_url = photo.image.url if photo.image else None
            if image_url and request:
                image_url = request.build_absolute_uri(image_url)

            result.append({
                'id': photo.id,
                'label': photo.label,
                'image': image_url,
                'created_at': photo.created_at,
            })

        return result

    def get_client_logo(self, obj):
        if not obj.client or not obj.client.logo:
            return None

        url = obj.client.logo.url
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request else url

    def get_technicians_details(self, obj):
        return [
            {
                'name': (
                    f'{technician.first_name} {technician.last_name}'.strip()
                    or technician.username
                )
            }
            for technician in obj.technicians.all()
        ]

    def get_signature_details(self, obj):
        try:
            signature = obj.signature
        except ServiceOrderSignature.DoesNotExist:
            return None

        signature_url = None
        if signature.client_signature:
            signature_url = signature.client_signature.url
            request = self.context.get('request')
            if request:
                signature_url = request.build_absolute_uri(signature_url)

        technician_signature_url = None
        if signature.technician_signature:
            technician_signature_url = signature.technician_signature.url
            request = self.context.get('request')
            if request:
                technician_signature_url = request.build_absolute_uri(
                    technician_signature_url
                )

        return {
            'client_name': signature.client_name,
            'client_signature': signature_url,
            'technician_name': signature.technician_name,
            'technician_signature': technician_signature_url,
            'signed_at': signature.signed_at,
        }


class ServiceOrderSerializer(serializers.ModelSerializer):
    os_number = serializers.CharField(
        validators=[
            UniqueValidator(
                queryset=ServiceOrder.objects.all(),
                message="Já existe uma Ordem de Serviço com este número. Por favor, informe outro número."
            )
        ]
    )
    client_name = serializers.ReadOnlyField(source='client.name')
    client_logo = serializers.SerializerMethodField()
    technicians_details = serializers.SerializerMethodField()
    signature_details = serializers.SerializerMethodField()
    
    # Aponta para o User em vez de TeamMember
    technicians = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=User.objects.all(),
        required=False
    )
    
    order_equipments = ServiceOrderEquipmentSerializer(many=True, read_only=True)
    order_equipments_input = serializers.JSONField(required=False, write_only=True)
    photos = serializers.SerializerMethodField()

    class Meta:
        model = ServiceOrder
        fields = '__all__'

    def get_photos(self, obj):
        request = self.context.get('request')
        result = []

        for photo in obj.photos.all():
            image_url = photo.image.url if photo.image else None
            if image_url and request:
                image_url = request.build_absolute_uri(image_url)

            result.append({
                'id': str(photo.id),
                'label': photo.label,
                'image': image_url,
                'created_at': photo.created_at,
            })

        return result

    def get_client_logo(self, obj):
        if obj.client and obj.client.logo:
            request = self.context.get('request')
            logo_url = obj.client.logo.url
            if request:
                return request.build_absolute_uri(logo_url)
            return logo_url
        return None

    def get_technicians_details(self, obj):
        return [
            {
                "id": tech.id, 
                "name": f"{tech.first_name} {tech.last_name}".strip() or tech.username
            } 
            for tech in obj.technicians.all()
        ]

    def get_signature_details(self, obj):
        try:
            sig = obj.signature
        except ServiceOrderSignature.DoesNotExist:
            return None

        request = self.context.get('request')
        client_sig_url = sig.client_signature.url if sig.client_signature else None

        if client_sig_url and request:
            client_sig_url = request.build_absolute_uri(client_sig_url)

        return {
            "client_name": sig.client_name,
            "client_signature": client_sig_url,
            "technician_name": sig.technician_name
        }

    def create(self, validated_data):
        technicians_list = validated_data.pop('technicians', [])
        order_equipments_data = validated_data.pop('order_equipments_input', None)
        if not order_equipments_data:
            order_equipments_data = validated_data.pop('order_equipments', [])

        service_order = ServiceOrder.objects.create(**validated_data)

        if technicians_list:
            service_order.technicians.set(technicians_list)

        for eq in order_equipments_data:
            if isinstance(eq, dict):
                equipment_id = eq.get('equipment')
                template_id = eq.get('template')
                
                if equipment_id:
                    ServiceOrderEquipment.objects.create(
                        service_order=service_order,
                        equipment_id=equipment_id,
                        template_id=template_id if template_id else None
                    )

        return service_order

    def update(self, instance, validated_data):
        technicians_list = validated_data.pop('technicians', None)
        order_equipments_data = validated_data.pop('order_equipments_input', None)
        
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if technicians_list is not None:
            instance.technicians.set(technicians_list)

        if order_equipments_data is not None:
            instance.order_equipments.all().delete()
            for eq in order_equipments_data:
                if isinstance(eq, dict):
                    equipment_id = eq.get('equipment')
                    template_id = eq.get('template')
                    if equipment_id:
                        ServiceOrderEquipment.objects.create(
                            service_order=instance,
                            equipment_id=equipment_id,
                            template_id=template_id if template_id else None
                        )

        return instance

class FinancialRecordSerializer(serializers.ModelSerializer):
    client_name = serializers.ReadOnlyField(source='client.name')

    class Meta:
        model = FinancialRecord
        fields = '__all__'

class InspectionItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = InspectionItem
        fields = ['id', 'category', 'label', 'status', 'observation', 'order']
        extra_kwargs = {'category': {'required': False}}

class InspectionCategorySerializer(serializers.ModelSerializer):
    items = InspectionItemSerializer(many=True, required=False)

    class Meta:
        model = InspectionCategory
        fields = ['id', 'template', 'title', 'order', 'items', 'created_at']
        extra_kwargs = {'template': {'required': False}}

class InspectionTemplateSerializer(serializers.ModelSerializer):
    categories = InspectionCategorySerializer(many=True, required=False)
    photos = InspectionPhotoSerializer(many=True, required=False) # Adiciona as fotos do modelo
    equipment_name = serializers.ReadOnlyField(source='equipment.name')
    equipment_type = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)
    equipment = serializers.PrimaryKeyRelatedField(
        queryset=Equipment.objects.all(),
        required=False,
        allow_null=True
    )

    class Meta:
        model = InspectionTemplate
        fields = [
            'id', 
            'name', 
            'equipment', 
            'equipment_name', 
            'equipment_type', 
            'categories', 
            'photos',
            'created_at'
        ]

    def create(self, validated_data):
        categories_data = validated_data.pop('categories', [])
        photos_data = validated_data.pop('photos', [])
        
        template = InspectionTemplate.objects.create(**validated_data)

        # Salva as categorias e itens
        for cat_data in categories_data:
            items_data = cat_data.pop('items', [])
            category = InspectionCategory.objects.create(template=template, **cat_data)
            for item_data in items_data:
                InspectionItem.objects.create(category=category, **item_data)

        # Salva as fotografias padrão do template
        for photo_data in photos_data:
            InspectionPhoto.objects.create(template=template, **photo_data)

        return template

    def update(self, instance, validated_data):
        categories_data = validated_data.pop('categories', None)
        validated_data.pop('photos', None) # Ignora aqui para tratarmos de forma limpa no frontend
        
        instance.name = validated_data.get('name', instance.name)
        instance.equipment_type = validated_data.get('equipment_type', instance.equipment_type)
        instance.equipment = validated_data.get('equipment', instance.equipment)
        instance.save()

        if categories_data is not None:
            instance.categories.all().delete()
            for cat_data in categories_data:
                items_data = cat_data.pop('items', [])
                category = InspectionCategory.objects.create(template=instance, **cat_data)
                for item_data in items_data:
                    InspectionItem.objects.create(category=category, **item_data)

        return instance

class TeamMemberSerializer(serializers.ModelSerializer):
    initials = serializers.ReadOnlyField()

    class Meta:
        model = TeamMember
        fields = [
            'id', 
            'company_name', 
            'name', 
            'email', 
            'role', 
            'status', 
            'initials', 
            'created_at'
        ]

class PlatformCompanySerializer(serializers.ModelSerializer):
    formatted_plan = serializers.SerializerMethodField()

    class Meta:
        model = PlatformCompany
        fields = '__all__'

    def get_formatted_plan(self, obj):
        return f"{obj.plan} · R$ {obj.monthly_fee:,.0f}/mês".replace(",", ".")

class EquipmentSerializer(serializers.ModelSerializer):
    client_name = serializers.ReadOnlyField(source='client.name')

    class Meta:
        model = Equipment
        fields = '__all__'