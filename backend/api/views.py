from .serializers import ServiceOrderListSerializer
import io
import base64
import requests
from django.shortcuts import get_object_or_404
from django.http import HttpResponse
from django.core.files.base import ContentFile
from rest_framework.views import APIView
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from django.utils.decorators import method_decorator
from django.views.decorators.clickjacking import xframe_options_exempt
from django.conf import settings
from rest_framework.permissions import IsAuthenticated
from rest_framework import viewsets, parsers, generics, status
from .permissions import IsAdminUserCustom
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import get_user_model
from django.db.models import Sum
from .models import (
    Client, ClientPortalAccess, ServiceOrder, FinancialRecord, InspectionTemplate, InspectionCategory, 
    InspectionItem, InspectionPhoto, TeamMember, PlatformCompany, Equipment,
    ServiceOrderEquipment, InspectionResponse, ServiceOrderSignature
)
from .serializers import (
    ClientSerializer, ServiceOrderSerializer, FinancialRecordSerializer,
    InspectionTemplateSerializer, InspectionCategorySerializer, InspectionItemSerializer, 
    InspectionPhotoSerializer, TeamMemberSerializer, PlatformCompanySerializer, 
    RegisterSerializer, UserSerializer, EquipmentSerializer,
    PublicPortalServiceOrderSerializer
)

User = get_user_model()

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by('-date_joined')
    serializer_class = UserSerializer
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'me']:
            return [IsAuthenticated()]
        return [IsAdminUserCustom()]

    @action(detail=False, methods=['get', 'put', 'patch'], url_path='me')
    def me(self, request):
        user = request.user
        if request.method == 'GET':
            serializer = self.get_serializer(user)
            return Response(serializer.data)
        
        # Atualização dos dados do próprio utilizador
        serializer = self.get_serializer(user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)

        # Adiciona os campos diretamente dentro do Token JWT
        token['username'] = user.username
        token['email'] = user.email
        token['first_name'] = user.first_name
        token['last_name'] = user.last_name
        token['role'] = getattr(user, 'role', '')
        token['is_superuser'] = user.is_superuser
        token['is_active'] = user.is_active

        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer

class ClientViewSet(viewsets.ModelViewSet):
    queryset = Client.objects.all().order_by('-created_at')
    serializer_class = ClientSerializer

    @action(
        detail=True,
        methods=['post'],
        url_path='portal-relatorios',
        permission_classes=[IsAdminUserCustom]
    )
    def portal_relatorios(self, request, pk=None):
        client = self.get_object()

        has_completed_orders = ServiceOrder.objects.filter(
            client=client,
            status='concluida'
        ).exists()

        if not has_completed_orders:
            return Response(
                {
                    'detail': 'Este cliente ainda não possui relatórios de serviços concluídos.'
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        portal, created = ClientPortalAccess.objects.get_or_create(
            client=client
        )

        return Response(
            {
                'token': str(portal.token),
                'created': created
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK
        )

class ServiceOrderViewSet(viewsets.ModelViewSet):
    queryset = ServiceOrder.objects.all()
    serializer_class = ServiceOrderSerializer

    def get_queryset(self):
        queryset = ServiceOrder.objects.select_related('client')

        # Listagem: apenas dados necessários à tabela e aos cartões.
        if self.action == 'list':
            return queryset.order_by('-created_at')

        # Detalhes: carregar os dados completos apenas quando necessários.
        return queryset.select_related(
            'signature'
        ).prefetch_related(
            'technicians',
            'order_equipments__equipment',
            'order_equipments__template__categories__items',
            'order_equipments__responses',
            'photos',
        ).order_by('-created_at')

    def get_serializer_class(self):
        if self.action == 'list':
            return ServiceOrderListSerializer
        return ServiceOrderSerializer

    @action(detail=True, methods=['post'], url_path='execute')
    def execute(self, request, pk=None):
        service_order = self.get_object()

        # 1. Atualizar dados gerais da Ordem de Serviço
        service_order.status = request.data.get('status', 'concluida')
        service_order.complementary_services = request.data.get('complementary_services', service_order.complementary_services)
        service_order.conclusions = request.data.get('conclusions', service_order.conclusions)
        
        if 'check_in' in request.data:
            service_order.check_in = request.data.get('check_in')
        if 'check_out' in request.data:
            service_order.check_out = request.data.get('check_out')

        if 'technicians' in request.data:
            service_order.technicians.set(request.data.get('technicians', []))

        service_order.save()

        # 2. Processar Equipamentos e Respostas do Checklist
        order_equipments = request.data.get('order_equipments', [])
        for eq_data in order_equipments:
            eq_id = eq_data.get('id')
            equipment_id = eq_data.get('equipment')
            template_id = eq_data.get('template')

            if eq_id:
                order_eq = ServiceOrderEquipment.objects.filter(id=eq_id, service_order=service_order).first()
            else:
                order_eq = ServiceOrderEquipment.objects.create(
                    service_order=service_order,
                    equipment_id=equipment_id,
                    template_id=template_id
                )

            if order_eq:
                responses = eq_data.get('responses', [])
                for resp in responses:
                    item_id = resp.get('item')
                    status_val = resp.get('status', 'SIM')
                    value_val = resp.get('value', '')

                    InspectionResponse.objects.update_or_create(
                        order_equipment=order_eq,
                        item_id=item_id,
                        defaults={
                            'status': status_val,
                            'value': value_val
                        }
                    )

        # 3. Processar Assinaturas (Técnico e Cliente) de forma totalmente segura
        signature_data = request.data.get('signature')
        if signature_data:
            try:
                sig_obj, created = ServiceOrderSignature.objects.get_or_create(
                    service_order=service_order
                )
                
                sig_obj.client_name = signature_data.get('client_name', '')
                sig_obj.technician_name = signature_data.get('technician_name', '')
                sig_obj.save()

                import base64
                from django.core.files.base import ContentFile

                # Cliente
                client_sig_b64 = signature_data.get('client_signature')
                if client_sig_b64 and isinstance(client_sig_b64, str) and 'data:image' in client_sig_b64:
                    try:
                        # Extrai a string base64 de forma limpa, ignorando o cabeçalho exato
                        imgstr = client_sig_b64.split(';base64,')[1]
                        sig_obj.client_signature.save(
                            f"client_sig_{service_order.id}.png", 
                            ContentFile(base64.b64decode(imgstr)), 
                            save=True
                        )
                    except Exception as e:
                        import traceback
                        traceback.print_exc()
                        print("Erro detalhado ao salvar imagem do cliente:", e)

                # Técnico
                tech_sig_b64 = signature_data.get('technician_signature')
                if tech_sig_b64 and isinstance(tech_sig_b64, str) and 'data:image' in tech_sig_b64:
                    try:
                        imgstr = tech_sig_b64.split(';base64,')[1]
                        sig_obj.technician_signature.save(
                            f"tech_sig_{service_order.id}.png", 
                            ContentFile(base64.b64decode(imgstr)), 
                            save=True
                        )
                    except Exception as e:
                        import traceback
                        traceback.print_exc()
                        print("Erro detalhado ao salvar imagem do técnico:", e)

            except Exception as sig_err:
                import traceback
                traceback.print_exc()
                print("Erro geral ao processar assinaturas:", sig_err)

        # Retorna o sucesso da operação para o frontend
        serializer = self.get_serializer(service_order)
        return Response(serializer.data, status=status.HTTP_200_OK)


        # ==========================================
        # INTEGRAÇÃO ZAPSIGN COMENTADA (GUARDADA PARA O FUTURO)
        # ==========================================
        
        # 4. Integração com a ZapSign para Assinatura do Cliente
        client_email = service_order.client.contact_email or service_order.client.access_email or "cliente@exemplo.com"
        client_name = (signature_data and signature_data.get('client_name')) or service_order.client.name

        #import io
        #import base64
        #from reportlab.lib.pagesizes import letter
        #from reportlab.pdfgen import canvas

        #buffer = io.BytesIO()
        #p = canvas.Canvas(buffer, pagesize=letter)
        
        #p.setFont("Helvetica-Bold", 14)
        #p.drawString(50, 750, f"RELATÓRIO DE EXECUÇÃO - O.S. #{service_order.os_number}")
        
        #p.setFont("Helvetica", 10)
        #p.drawString(50, 725, f"Cliente: {service_order.client.name}")
        #p.drawString(50, 710, f"Escopo: {service_order.scope or 'N/A'}")
        #p.drawString(50, 695, f"Serviços Complementares: {service_order.complementary_services or 'N/A'}")
        #p.drawString(50, 680, f"Conclusões: {service_order.conclusions or 'N/A'}")
        
        #p.drawString(50, 630, "Documento gerado automaticamente pelo sistema de gestão.")
        #p.showPage()
        #p.save()

        #buffer.seek(0)
        #pdf_b64_encoded = base64.b64encode(buffer.read()).decode('utf-8')

        #payload = {
        #    "name": f"Relatório de Execução - O.S. #{service_order.os_number}",
        #    "sandbox": True,
        #    "base64_pdf": pdf_b64_encoded,
        #    "signers": [
        #        {
        #            "name": client_name,
        #            "email": client_email,
        #            "auth_mode": "token"
        #        }
        #    ]
        #}

        #headers = {
        #    "Authorization": f"Bearer {settings.ZAPSIGN_API_TOKEN}",
        #    "Content-Type": "application/json"
        #}

        #try:
        #    url_zapsign = f"{settings.ZAPSIGN_API_URL}/docs/?token={settings.ZAPSIGN_API_TOKEN}"
        #    response = requests.post(url_zapsign, json=payload, headers=headers)

        #    if response.status_code in [200, 201]:
        #        res_data = response.json()
        #        service_order.zapsign_doc_token = res_data.get('token')
        #        service_order.client_sign_url = res_data['signers'][0].get('sign_url')
        #        service_order.is_zapsign_signed = False
        #        service_order.save()

                # Tenta consultar o documento na ZapSign para ver se já existe imagem de assinatura
       #         doc_token = res_data.get('token')
       #         if doc_token:
       #             url_detalhe = f"{settings.ZAPSIGN_API_URL}/docs/{doc_token}/?token={settings.ZAPSIGN_API_TOKEN}"
       #             resp_detalhe = requests.get(url_detalhe)
       #             if resp_detalhe.status_code == 200:
       #                 doc_info = resp_detalhe.json()
       #                 signers_list = doc_info.get('signers', [])
       #                 if signers_list and sig_obj:
       #                     sig_image_url = signers_list[0].get('signature_image')
       #                     if sig_image_url:
       #                         try:
       #                             import urllib.request
       #                             from django.core.files.base import ContentFile
       #                             req_img = urllib.request.urlopen(sig_image_url)
       #                             sig_obj.client_signature.save(f"client_sig_{service_order.id}.png", ContentFile(req_img.read()), save=True)
       #                         except Exception as img_err:
       #                             print("Erro ao descarregar imagem da ZapSign:", img_err)
       # except Exception as e:
       #     print("Erro ao comunicar com a ZapSign:", e)

        #serializer = self.get_serializer(service_order)
        #return Response(serializer.data, status=status.HTTP_200_OK)

    #@action(detail=True, methods=['get'], url_path='sync-signature')
    #def sync_signature(self, request, pk=None):
    #    service_order = self.get_object()
        
    #    if not service_order.zapsign_doc_token:
    #        return Response({"error": "Esta O.S. não possui token da ZapSign."}, status=400)

        # URL limpa sem expor o token na query string
    #    url_zapsign = f"{settings.ZAPSIGN_API_URL}/docs/{service_order.zapsign_doc_token}/"
        
        # Cabeçalho obrigatório com Bearer Token (exatamente como funcionou no curl)
    #    headers = {
    #        "Authorization": f"Bearer {settings.ZAPSIGN_API_TOKEN}",
    #        "Content-Type": "application/json"
    #    }
        
    #    try:
    #        response = requests.get(url_zapsign, headers=headers)

    #        if response.status_code == 200:
    #            doc_data = response.json()
    #            signers = doc_data.get('signers', [])
                
    #            if signers:
    #                signer = signers[0]
    #                sig_image_url = signer.get('signature_image')
                    
    #                if sig_image_url:
    #                    sig_obj, _ = ServiceOrderSignature.objects.get_or_create(service_order=service_order)
                        
    #                    import urllib.request
    #                    from django.core.files.base import ContentFile
                        
    #                    req_img = urllib.request.urlopen(sig_image_url)
    #                    sig_obj.client_signature.save(
    #                        f"client_sig_{service_order.id}.png", 
    #                        ContentFile(req_img.read()), 
    #                        save=True
    #                    )
                        
                        # Devolve os dados atualizados da O.S. para o frontend exibir a imagem fresca
    #                    serializer = self.get_serializer(service_order, context={'request': request})
    #                    return Response(serializer.data, status=status.HTTP_200_OK)
            
    #        return Response({"error": "Ainda não há imagem de assinatura disponível na ZapSign."}, status=400)
    #    except Exception as e:
    #        return Response({"error": str(e)}, status=500)

class FinancialRecordViewSet(viewsets.ModelViewSet):
    queryset = FinancialRecord.objects.all().order_by('-created_at')
    serializer_class = FinancialRecordSerializer

class InspectionTemplateViewSet(viewsets.ModelViewSet):
    queryset = InspectionTemplate.objects.all().order_by('-created_at')
    serializer_class = InspectionTemplateSerializer

class InspectionCategoryViewSet(viewsets.ModelViewSet):
    queryset = InspectionCategory.objects.all()
    serializer_class = InspectionCategorySerializer

class InspectionItemViewSet(viewsets.ModelViewSet):
    queryset = InspectionItem.objects.all()
    serializer_class = InspectionItemSerializer

class InspectionPhotoViewSet(viewsets.ModelViewSet):
    queryset = InspectionPhoto.objects.all()
    serializer_class = InspectionPhotoSerializer
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def perform_destroy(self, instance):
        image_name = instance.image.name if instance.image else None
        storage = instance.image.storage if instance.image else None

        # Primeiro remove o registo. Só depois elimina o ficheiro físico.
        instance.delete()

        if image_name and storage:
            storage.delete(image_name)

class TeamMemberViewSet(viewsets.ModelViewSet):
    queryset = TeamMember.objects.all().order_by('-created_at')
    serializer_class = TeamMemberSerializer

class PlatformCompanyViewSet(viewsets.ModelViewSet):
    queryset = PlatformCompany.objects.all().order_by('-created_at')
    serializer_class = PlatformCompanySerializer

    @action(detail=False, methods=['get'])
    def stats(self, request):
        active_companies = PlatformCompany.objects.filter(status='ativa').count()
        total_users = PlatformCompany.objects.aggregate(Sum('users_count'))['users_count__sum'] or 0
        monthly_revenue = PlatformCompany.objects.filter(status='ativa').aggregate(Sum('monthly_fee'))['monthly_fee__sum'] or 0
        trial_companies = PlatformCompany.objects.filter(status='trial').count()

        if monthly_revenue >= 1000:
            formatted_mrr = f"R$ {monthly_revenue / 1000:.1f}k".replace(".", ",")
        else:
            formatted_mrr = f"R$ {monthly_revenue:.2f}"

        stats_data = [
            {"title": "Empresas Ativas", "value": active_companies},
            {"title": "Utilizadores Totais", "value": total_users},
            {"title": "MRR (Receita Mensal)", "value": formatted_mrr},
            {"title": "Empresas em Trial", "value": trial_companies},
        ]
        return Response(stats_data, status=status.HTTP_200_OK)

class EquipmentViewSet(viewsets.ModelViewSet):
    queryset = Equipment.objects.all().order_by('-created_at')
    serializer_class = EquipmentSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        client_id = self.request.query_params.get('client')
        if client_id:
            queryset = queryset.filter(client_id=client_id)
        return queryset



class PublicClientReportsPortalView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, token):
        portal = get_object_or_404(
            ClientPortalAccess.objects.select_related('client'),
            token=token
        )

        orders = (
            ServiceOrder.objects
            .filter(
                client_id=portal.client_id,
                status='concluida'
            )
            .select_related('client', 'signature')
            .prefetch_related(
                'technicians',
                'order_equipments__equipment',
                'order_equipments__template__categories__items',
                'order_equipments__responses',
                'photos',
            )
            .order_by('-execution_start', '-created_at')
        )

        serializer = PublicPortalServiceOrderSerializer(
            orders,
            many=True,
            context={'request': request}
        )

        client_logo = None
        if portal.client.logo:
            client_logo = request.build_absolute_uri(portal.client.logo.url)

        return Response({
            'client': {
                'name': portal.client.name,
                'logo': client_logo,
            },
            'reports': serializer.data,
        }, status=status.HTTP_200_OK)


class PublicServiceOrderDetailView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, token):
        os_obj = get_object_or_404(ServiceOrder, public_token=token)
        serializer = ServiceOrderSerializer(os_obj, context={"request": request})
        data = serializer.data

        sig = ServiceOrderSignature.objects.filter(service_order=os_obj).first()
        data["signature"] = {
            "client_name": sig.client_name if sig else os_obj.client.name,
            "client_signature": (
                request.build_absolute_uri(sig.client_signature.url)
                if sig and sig.client_signature else None
            ),
            "signed_at": sig.signed_at if sig else None,
        }
        return Response(data, status=status.HTTP_200_OK)


@method_decorator(xframe_options_exempt, name='dispatch')
class PublicServiceOrderPDFView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, token):
        os_obj = get_object_or_404(ServiceOrder, public_token=token)
        sig = ServiceOrderSignature.objects.filter(service_order=os_obj).first()

        buffer = io.BytesIO()
        p = canvas.Canvas(buffer, pagesize=A4)
        width, height = A4
        y = height - 50

        p.setFont("Helvetica-Bold", 14)
        p.drawString(45, y, f"RELATÓRIO DE EXECUÇÃO - O.S. #{os_obj.os_number}")
        y -= 24

        p.setFont("Helvetica", 10)
        p.drawString(45, y, f"Cliente: {os_obj.client.name}")
        y -= 16
        p.drawString(45, y, f"Status: {os_obj.get_status_display()}")
        y -= 16

        if os_obj.execution_address:
            p.drawString(45, y, f"Local: {os_obj.execution_address}")
            y -= 16

        if os_obj.scope:
            p.setFont("Helvetica-Bold", 10)
            p.drawString(45, y, "Escopo do Serviço:")
            y -= 14
            p.setFont("Helvetica", 9.5)
            for line in str(os_obj.scope).splitlines():
                p.drawString(55, y, line[:95])
                y -= 13
            y -= 6

        if os_obj.complementary_services:
            p.setFont("Helvetica-Bold", 10)
            p.drawString(45, y, "Serviços Complementares:")
            y -= 14
            p.setFont("Helvetica", 9.5)
            for line in str(os_obj.complementary_services).splitlines():
                p.drawString(55, y, line[:95])
                y -= 13
            y -= 6

        if os_obj.conclusions:
            p.setFont("Helvetica-Bold", 10)
            p.drawString(45, y, "Conclusões Técnicas:")
            y -= 14
            p.setFont("Helvetica", 9.5)
            for line in str(os_obj.conclusions).splitlines():
                p.drawString(55, y, line[:95])
                y -= 13
            y -= 10

        # Bloco de assinatura do cliente no PDF
        y = max(y, 140)
        p.setFont("Helvetica-Bold", 10)
        p.drawString(45, y, "Validação e Assinatura do Cliente:")
        y -= 16
        p.setFont("Helvetica", 9.5)
        signer_name = (sig.client_name if sig and sig.client_name else os_obj.client.name)
        p.drawString(45, y, f"Responsável: {signer_name}")
        y -= 12

        if sig and sig.client_signature:
            try:
                p.drawImage(
                    sig.client_signature.path,
                    45,
                    y - 55,
                    width=160,
                    height=50,
                    preserveAspectRatio=True,
                    mask='auto'
                )
                y -= 68
                p.setFont("Helvetica", 8.5)
                p.drawString(45, y, f"Assinado em: {sig.signed_at.strftime('%d/%m/%Y %H:%M')}")
            except Exception:
                p.drawString(45, y - 15, "Assinatura registada.")
        else:
            p.drawString(45, y - 15, "Pendente de assinatura do cliente.")

        p.showPage()
        p.save()

        buffer.seek(0)
        response = HttpResponse(buffer.getvalue(), content_type="application/pdf")
        response["Content-Disposition"] = f'inline; filename="OS_{os_obj.os_number}.pdf"'
        return response


class PublicServiceOrderSignView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, token):
        os_obj = get_object_or_404(ServiceOrder, public_token=token)
        client_name = (request.data.get("client_name") or "").strip()
        client_sig_b64 = request.data.get("client_signature")

        if not client_name:
            return Response(
                {"error": "O nome do responsável é obrigatório."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not client_sig_b64 or not isinstance(client_sig_b64, str) or ";base64," not in client_sig_b64:
            return Response(
                {"error": "Assinatura inválida ou em falta."},
                status=status.HTTP_400_BAD_REQUEST
            )

        sig_obj, _ = ServiceOrderSignature.objects.get_or_create(
            service_order=os_obj,
            defaults={"technician_name": "Guilherme C. Junior"}
        )
        sig_obj.client_name = client_name
        if not sig_obj.technician_name:
            sig_obj.technician_name = "Guilherme C. Junior"
        sig_obj.save()

        try:
            imgstr = client_sig_b64.split(";base64,")[1]
            sig_obj.client_signature.save(
                f"client_sig_{os_obj.id}.png",
                ContentFile(base64.b64decode(imgstr)),
                save=True
            )
        except Exception as e:
            return Response(
                {"error": f"Erro ao guardar a assinatura: {str(e)}"},
                status=status.HTTP_400_BAD_REQUEST
            )

        client_sig_url = (
            request.build_absolute_uri(sig_obj.client_signature.url)
            if sig_obj.client_signature else None
        )

        return Response({
            "message": "Assinatura registada com sucesso.",
            "os_number": os_obj.os_number,
            "client_name": sig_obj.client_name,
            "client_signature": client_sig_url,
            "signed_at": sig_obj.signed_at,
        }, status=status.HTTP_200_OK)