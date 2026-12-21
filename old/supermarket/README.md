# SuperMarket Control

Aplicación de escritorio para registrar productos y consultar el inventario de un supermercado pequeño, construida con Java Swing y SQLite.

## Requisitos

- JDK 17 o superior
- Maven 3.9 o superior

## Ejecutar

Desde esta carpeta, ejecuta:

```powershell
mvn clean compile exec:java
```

Maven descargará el controlador JDBC de SQLite la primera vez.

La base de datos se crea automáticamente en `.supermarket-control/products.db`, dentro de la carpeta personal del usuario. Los precios se almacenan en centavos para conservar sus dos decimales.

## Funciones incluidas

- Registrar productos con nombre, categoría, precio y cantidad.
- Consultar los productos guardados en la tabla.
- Validar los datos antes de guardarlos.
