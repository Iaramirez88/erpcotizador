import type { Data } from '@puckeditor/core'

/**
 * Plantillas iniciales para el header y el footer global del website builder.
 *
 * Se construyen como árboles Puck normales (bloques + zonas), de modo que el
 * usuario puede editarlas igual que el contenido de una página: reordenar,
 * duplicar, eliminar o cambiar cada bloque.
 */

function block(type: string, id: string, props: Record<string, unknown>) {
  return { type, props: { id, ...props } }
}

/** Header por defecto: navbar con marca/logo, enlaces y botón CTA. */
export function defaultHeaderBuilderData(): Data {
  return {
    root: { props: {} },
    content: [
      block('NavbarBlock', 'jc-header-nav', {
        brand: 'Mi marca',
        logoUrl: '',
        links: [
          { label: 'Inicio', href: '#' },
          { label: 'Servicios', href: '#servicios' },
          { label: 'Contacto', href: '#contacto' },
        ],
        buttonLabel: 'Cotizar',
        buttonHref: '#contacto',
        backgroundColor: '#ffffff',
        textColor: '#0f172a',
        sticky: 'sticky',
      }),
    ],
  } as Data
}

/** Footer por defecto: grid de 3 columnas (sobre ti / enlaces / contacto). */
export function defaultFooterBuilderData(): Data {
  const gridId = 'jc-footer-grid'

  return {
    root: { props: {} },
    content: [
      block('GridBlock', gridId, {
        columns: 3,
        gap: 24,
        backgroundColor: '#0f172a',
        paddingTop: '56px',
        paddingBottom: '56px',
        paddingLeft: '24px',
        paddingRight: '24px',
      }),
    ],
    zones: {
      [`${gridId}:column1`]: [
        block('TextBlock', 'jc-footer-about', {
          title: 'Mi marca',
          body: 'Breve descripción de tu negocio y lo que ofreces.',
          alignment: 'left',
          width: 'full',
        }),
      ],
      [`${gridId}:column2`]: [
        block('TextBlock', 'jc-footer-links', {
          title: 'Enlaces',
          body: 'Servicios\nPrecios\nContacto',
          alignment: 'left',
          width: 'full',
        }),
      ],
      [`${gridId}:column3`]: [
        block('TextBlock', 'jc-footer-contact', {
          title: 'Contacto',
          body: 'correo@ejemplo.com\n+57 300 000 0000\nBogotá, Colombia',
          alignment: 'left',
          width: 'full',
        }),
      ],
    },
  } as Data
}
