from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from api.views import (
    UserViewSet, ClientViewSet, ServiceOrderViewSet, FinancialRecordViewSet,
    InspectionTemplateViewSet, InspectionCategoryViewSet, InspectionItemViewSet,
    InspectionPhotoViewSet, TeamMemberViewSet, PlatformCompanyViewSet,
    RegisterView, CustomTokenObtainPairView, EquipmentViewSet, PublicServiceOrderDetailView, PublicServiceOrderPDFView, PublicClientReportsPortalView, PublicServiceOrderSignView
)

router = DefaultRouter()
router.register(r'users', UserViewSet, basename='user')
router.register(r'clients', ClientViewSet)
router.register(r'service-orders', ServiceOrderViewSet)
router.register(r'financial-records', FinancialRecordViewSet)
router.register(r'inspection-templates', InspectionTemplateViewSet)
router.register(r'inspection-categories', InspectionCategoryViewSet)
router.register(r'inspection-items', InspectionItemViewSet)
router.register(r'inspection-photos', InspectionPhotoViewSet)
router.register(r'team-members', TeamMemberViewSet)
router.register(r'platform-companies', PlatformCompanyViewSet)
router.register(r'equipments', EquipmentViewSet)

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include(router.urls)),
    path('api/auth/register/', RegisterView.as_view(), name='auth_register'),
    path('api/auth/login/', CustomTokenObtainPairView.as_view(), name='auth_login'),
    path('api/auth/refresh/', TokenRefreshView.as_view(), name='auth_refresh'),
    path('api/public/portal-relatorios/<uuid:token>/', PublicClientReportsPortalView.as_view(), name='public-portal-relatorios'),
    path('api/public/os/<uuid:token>/', PublicServiceOrderDetailView.as_view(), name='public-os-detail'),
    path('api/public/os/<uuid:token>/pdf/', PublicServiceOrderPDFView.as_view(), name='public-os-pdf'),
    path('api/public/os/<uuid:token>/sign/', PublicServiceOrderSignView.as_view(), name='public-os-sign'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)